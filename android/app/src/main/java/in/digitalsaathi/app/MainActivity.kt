package `in`.digitalsaathi.app

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import `in`.digitalsaathi.app.service.FloatingAssistantService
import `in`.digitalsaathi.app.service.SaathiAccessibilityService
import `in`.digitalsaathi.app.service.ScreenCaptureService

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val sharedSelectedText = intent?.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()

        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    SaathiBackgroundSetupScreen(
                        initialSelectedText = sharedSelectedText,
                        onStartAndMinimizeToBackground = {
                            val serviceIntent = Intent(this, FloatingAssistantService::class.java)
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                startForegroundService(serviceIntent)
                            } else {
                                startService(serviceIntent)
                            }
                            moveTaskToBack(true)
                        }
                    )
                }
            }
        }
    }
}

@Composable
fun SaathiBackgroundSetupScreen(
    initialSelectedText: String?,
    onStartAndMinimizeToBackground: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val accessibilityConnected by SaathiAccessibilityService.isConnected.collectAsState()

    var overlayGranted by remember { mutableStateOf(Settings.canDrawOverlays(context)) }
    var screenCaptureReady by remember { mutableStateOf(ScreenCaptureService.instance != null) }
    var micGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                overlayGranted = Settings.canDrawOverlays(context)
                screenCaptureReady = (ScreenCaptureService.instance != null)
                micGranted = ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.RECORD_AUDIO
                ) == PackageManager.PERMISSION_GRANTED
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val micLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> micGranted = granted }

    val notifLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { }

    val projectionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { res ->
        if (res.resultCode == Activity.RESULT_OK && res.data != null) {
            val captureIntent = Intent(context, ScreenCaptureService::class.java).apply {
                putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, res.resultCode)
                putExtra(ScreenCaptureService.EXTRA_DATA, res.data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(captureIntent)
            } else {
                context.startService(captureIntent)
            }
            screenCaptureReady = true
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Digital Saathi", style = MaterialTheme.typography.headlineMedium)
        Text(
            "Launch permissions once, then minimize Digital Saathi. The floating widget stays ready over X/Twitter, Chrome, DigiLocker, and every app.",
            style = MaterialTheme.typography.bodyMedium
        )

        Button(
            onClick = {
                micLauncher.launch(Manifest.permission.RECORD_AUDIO)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(if (micGranted) "1. Microphone Allowed" else "1. Allow Microphone & Notifications")
        }

        Button(
            onClick = {
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${context.packageName}")
                )
                context.startActivity(intent)
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(if (overlayGranted) "2. Floating Overlay Allowed" else "2. Allow Display Over Other Apps")
        }

        Button(
            onClick = {
                context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                if (accessibilityConnected)
                    "3. Accessibility Connected (Create & Edit)"
                else
                    "3. Enable Accessibility Service"
            )
        }

        OutlinedButton(
            onClick = {
                val mgr = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                projectionLauncher.launch(mgr.createScreenCaptureIntent())
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                if (screenCaptureReady)
                    "4. Screen Sharing Ready (Navigate Mode)"
                else
                    "4. Enable Screen Sharing (Optional for Navigate)"
            )
        }

        Spacer(Modifier.height(4.dp))

        Text(
            "Backend: ${BuildConfig.SAATHI_BACKEND_URL}",
            style = MaterialTheme.typography.labelSmall
        )

        Button(
            enabled = overlayGranted,
            onClick = onStartAndMinimizeToBackground,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Dismiss App & Keep Floating Bubble")
        }

        if (!initialSelectedText.isNullOrBlank()) {
            Card {
                Column(Modifier.padding(14.dp)) {
                    Text("Received PROCESS_TEXT Selection", style = MaterialTheme.typography.labelLarge)
                    Spacer(Modifier.height(4.dp))
                    Text(initialSelectedText, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
    }
}
