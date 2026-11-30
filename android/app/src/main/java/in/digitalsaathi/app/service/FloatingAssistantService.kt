package `in`.digitalsaathi.app.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.view.Gravity
import android.view.WindowManager
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.app.NotificationCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import `in`.digitalsaathi.app.data.HttpSaathiBackendClient
import `in`.digitalsaathi.app.voice.TextToSpeechManager
import `in`.digitalsaathi.app.voice.VoiceRecognizerManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

enum class OverlayVertical(val label: String) {
    EDIT_ANALYZE("Edit"),
    CREATE("Create"),
    NAVIGATE("Navigate")
}

/**
 * Persistent background SYSTEM_ALERT_WINDOW overlay service.
 * Stays alive as a draggable floating bubble over all Android apps.
 * Tapping the bubble opens the 3 options (Edit, Create, Navigate + Screen Share)
 * and automatically invokes real-time voice listening without any text-input bar.
 */
class FloatingAssistantService : LifecycleService(), SavedStateRegistryOwner {

    private val savedStateController = SavedStateRegistryController.create(this)
    override val savedStateRegistry: SavedStateRegistry get() = savedStateController.savedStateRegistry

    private lateinit var windowManager: WindowManager
    private lateinit var layoutParams: WindowManager.LayoutParams
    private var overlayView: ComposeView? = null

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val backendClient = HttpSaathiBackendClient()
    private lateinit var voiceManager: VoiceRecognizerManager
    private lateinit var ttsManager: TextToSpeechManager

    override fun onCreate() {
        super.onCreate()
        savedStateController.performRestore(null)
        startForeground(NOTIFICATION_ID, buildNotification())

        voiceManager = VoiceRecognizerManager(this)
        ttsManager = TextToSpeechManager(this)
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

        layoutParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            x = 24
            y = 360
        }

        overlayView = ComposeView(this).apply {
            setViewTreeLifecycleOwner(this@FloatingAssistantService)
            setViewTreeSavedStateRegistryOwner(this@FloatingAssistantService)
            setContent {
                MaterialTheme {
                    FloatingSaathiWidget()
                }
            }
        }

        windowManager.addView(overlayView, layoutParams)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        super.onStartCommand(intent, flags, startId)
        return START_STICKY
    }

    private fun updateOverlayFocusable(focusable: Boolean) {
        val view = overlayView ?: return
        layoutParams.flags = if (focusable) {
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        } else {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        }
        windowManager.updateViewLayout(view, layoutParams)
    }

    @Composable
    private fun FloatingSaathiWidget() {
        val selectedCtx by SaathiAccessibilityService.selectedText.collectAsState()
        val activePkg by SaathiAccessibilityService.activePackage.collectAsState()

        var expanded by remember { mutableStateOf(false) }
        var activeVertical by remember { mutableStateOf(OverlayVertical.CREATE) }
        var language by remember { mutableStateOf("en") }
        var spokenTranscript by remember { mutableStateOf("") }
        var lastPrompt by remember { mutableStateOf("") }
        var isListening by remember { mutableStateOf(false) }
        var isLoading by remember { mutableStateOf(false) }
        var screenSharingEnabled by remember { mutableStateOf(ScreenCaptureService.instance != null) }

        var outputText by remember { mutableStateOf("") }
        var navGoal by remember { mutableStateOf("") }
        val stepHistory = remember { mutableStateListOf<String>() }
        val navChat = remember { mutableStateListOf<Pair<String, String>>() }
        var errorText by remember { mutableStateOf<String?>(null) }

        fun submitSpokenInstruction(spoken: String) {
            val trimmed = spoken.trim()
            if (trimmed.isBlank()) return
            lastPrompt = trimmed
            isLoading = true
            errorText = null

            serviceScope.launch {
                val nodes = SaathiAccessibilityService.captureCurrentUiHierarchy()
                if (activeVertical == OverlayVertical.NAVIGATE) {
                    val frame = if (screenSharingEnabled) {
                        val metrics = resources.displayMetrics
                        ScreenCaptureService.instance?.captureSingleFrameBase64(
                            metrics.widthPixels / 2,
                            metrics.heightPixels / 2,
                            metrics.densityDpi
                        )
                    } else null
                    val isFollowUp = navGoal.isNotBlank() && navChat.isNotEmpty()
                    val activeGoal = if (isFollowUp) navGoal else trimmed
                    val followUp = if (isFollowUp) trimmed else null
                    val result = backendClient.requestNavigationStepWithChat(
                        goal = activeGoal,
                        preferredLanguage = language,
                        appPackage = activePkg,
                        accessibilityNodes = nodes,
                        screenshotBase64 = frame,
                        stepHistory = stepHistory.toList(),
                        followUpQuestion = followUp,
                        chatHistory = navChat.toList()
                    )
                    isLoading = false
                    result.onSuccess { step ->
                        navGoal = activeGoal
                        navChat.add("user" to trimmed)
                        navChat.add("assistant" to step.instruction)
                        if (!isFollowUp) {
                            stepHistory.add("Step ${step.stepNumber}: ${step.instruction}")
                        }
                        ttsManager.speak(step.spokenInstruction, "$language-IN")
                    }.onFailure { err ->
                        errorText = err.message
                    }
                } else {
                    val modeHint = if (activeVertical == OverlayVertical.CREATE) "create" else "understand"
                    val result = backendClient.respond(
                        instruction = trimmed,
                        preferredLanguage = language,
                        modeHint = modeHint,
                        selectedText = selectedCtx?.selectedText,
                        appContext = activePkg,
                        accessibilityNodes = nodes,
                        screenshotBase64 = null
                    )
                    isLoading = false
                    result.onSuccess { res ->
                        outputText = res.generatedContent
                        ttsManager.speak(res.spokenReply, "${res.responseLanguage}-IN")
                    }.onFailure { err ->
                        errorText = err.message
                    }
                }
            }
        }

        fun startAutoListening() {
            isListening = true
            errorText = null
            val bcp = when (language) {
                "hi" -> "hi-IN"
                "kn" -> "kn-IN"
                "ta" -> "ta-IN"
                "te" -> "te-IN"
                else -> "en-IN"
            }
            voiceManager.startListening(
                bcp47Tag = bcp,
                onInterim = { spokenTranscript = it },
                onFinal = { finalText ->
                    spokenTranscript = finalText
                    isListening = false
                    submitSpokenInstruction(finalText)
                },
                onError = { msg ->
                    errorText = msg
                    isListening = false
                }
            )
        }

        LaunchedEffect(selectedCtx) {
            if (selectedCtx != null) {
                activeVertical = OverlayVertical.EDIT_ANALYZE
            }
        }

        LaunchedEffect(expanded) {
            updateOverlayFocusable(expanded)
            if (expanded) {
                screenSharingEnabled = (ScreenCaptureService.instance != null)
                startAutoListening()
            } else {
                voiceManager.stop()
                isListening = false
            }
        }

        if (!expanded) {
            // Persistent Circular Floating Bubble
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.pointerInput(Unit) {
                    detectDragGestures { change, dragAmount ->
                        change.consume()
                        layoutParams.x -= dragAmount.x.roundToInt()
                        layoutParams.y += dragAmount.y.roundToInt()
                        windowManager.updateViewLayout(overlayView, layoutParams)
                    }
                }
            ) {
                if (selectedCtx != null) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = Color(0xFF0F172A),
                        shadowElevation = 6.dp,
                        modifier = Modifier.clickable { expanded = true }
                    ) {
                        Text(
                            text = "Text ready · Tap bubble",
                            color = Color.White,
                            style = MaterialTheme.typography.labelSmall,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }

                Surface(
                    shape = CircleShape,
                    color = if (selectedCtx != null) Color(0xFF0F172A) else Color(0xFFD97706),
                    border = BorderStroke(2.dp, Color.White),
                    shadowElevation = 10.dp,
                    modifier = Modifier
                        .size(56.dp)
                        .clip(CircleShape)
                        .clickable { expanded = true }
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = "AI",
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            style = MaterialTheme.typography.titleMedium
                        )
                        if (selectedCtx != null) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(6.dp)
                                    .size(10.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFFFBBF24))
                            )
                        }
                    }
                }
            }
        } else {
            // Voice-First Floating Panel (Edit | Create | Navigate + Screen Sharing, NO text input bar)
            Surface(
                shape = RoundedCornerShape(24.dp),
                tonalElevation = 8.dp,
                shadowElevation = 12.dp,
                modifier = Modifier.pointerInput(Unit) {
                    detectDragGestures { change, dragAmount ->
                        change.consume()
                        layoutParams.x -= dragAmount.x.roundToInt()
                        layoutParams.y += dragAmount.y.roundToInt()
                        windowManager.updateViewLayout(overlayView, layoutParams)
                    }
                }
            ) {
                Column(
                    modifier = Modifier
                        .width(336.dp)
                        .heightIn(max = 530.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Digital Saathi", style = MaterialTheme.typography.titleMedium)
                        TextButton(onClick = { expanded = false }) { Text("Bubble") }
                    }

                    // 3 Options: Edit | Create | Navigate
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OverlayVertical.entries.forEach { vertical ->
                            FilterChip(
                                selected = activeVertical == vertical,
                                onClick = {
                                    activeVertical = vertical
                                    errorText = null
                                },
                                label = { Text(vertical.label, maxLines = 1) }
                            )
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("en" to "EN", "hi" to "HI", "kn" to "KN", "ta" to "TA", "te" to "TE").forEach { (code, label) ->
                            FilterChip(
                                selected = language == code,
                                onClick = { language = code },
                                label = { Text(label) }
                            )
                        }
                    }

                    if (activeVertical == OverlayVertical.NAVIGATE) {
                        Card {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    if (screenSharingEnabled) "Screen Sharing: ON" else "Screen Sharing: OFF",
                                    style = MaterialTheme.typography.labelMedium
                                )
                                Switch(
                                    checked = screenSharingEnabled,
                                    onCheckedChange = { wantOn ->
                                        if (wantOn && ScreenCaptureService.instance == null) {
                                            errorText = "Grant Screen Sharing once inside Digital Saathi setup."
                                            screenSharingEnabled = false
                                        } else {
                                            screenSharingEnabled = wantOn
                                        }
                                    }
                                )
                            }
                        }
                    }

                    // Real-Time Voice Listener Status (Auto-invoked, zero text input bar)
                    Card {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Button(
                                onClick = {
                                    if (isListening) {
                                        voiceManager.stop()
                                        isListening = false
                                    } else {
                                        startAutoListening()
                                    }
                                }
                            ) {
                                Text(if (isListening) "Listening..." else "Speak")
                            }
                            Text(
                                text = if (spokenTranscript.isNotBlank()) {
                                    "\"$spokenTranscript\""
                                } else {
                                    "Listening to your voice..."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    if (activeVertical == OverlayVertical.EDIT_ANALYZE && selectedCtx != null) {
                        Card {
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text("Selected in $activePkg", style = MaterialTheme.typography.labelSmall)
                                Text(
                                    selectedCtx?.selectedText.orEmpty().take(160),
                                    style = MaterialTheme.typography.bodySmall
                                )
                                OutlinedButton(
                                    enabled = !isLoading,
                                    onClick = {
                                        submitSpokenInstruction("Translate and summarize this selected text simply.")
                                    }
                                ) {
                                    Text("Translate & Summarize")
                                }
                            }
                        }
                    }

                    if (errorText != null) {
                        Text(errorText.orEmpty(), color = MaterialTheme.colorScheme.error)
                    }

                    if (activeVertical == OverlayVertical.NAVIGATE && navChat.isNotEmpty()) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            navChat.takeLast(4).forEach { (role, msg) ->
                                Card {
                                    Text(
                                        text = if (role == "user") "You: $msg" else "Saathi: $msg",
                                        style = MaterialTheme.typography.bodySmall,
                                        modifier = Modifier.padding(10.dp)
                                    )
                                }
                            }
                            Button(
                                enabled = !isLoading,
                                onClick = {
                                    isLoading = true
                                    serviceScope.launch {
                                        val nodes = SaathiAccessibilityService.captureCurrentUiHierarchy()
                                        val metrics = resources.displayMetrics
                                        val frame = if (screenSharingEnabled) {
                                            ScreenCaptureService.instance?.captureSingleFrameBase64(
                                                metrics.widthPixels / 2,
                                                metrics.heightPixels / 2,
                                                metrics.densityDpi
                                            )
                                        } else null
                                        val result = backendClient.requestNavigationStepWithChat(
                                            goal = navGoal,
                                            preferredLanguage = language,
                                            appPackage = activePkg,
                                            accessibilityNodes = nodes,
                                            screenshotBase64 = frame,
                                            stepHistory = stepHistory.toList(),
                                            chatHistory = navChat.toList()
                                        )
                                        isLoading = false
                                        result.onSuccess { step ->
                                            stepHistory.add("Step ${step.stepNumber}: ${step.instruction}")
                                            navChat.add("assistant" to "Step ${step.stepNumber}: ${step.instruction}")
                                            ttsManager.speak(step.spokenInstruction, "$language-IN")
                                        }.onFailure { err ->
                                            errorText = err.message
                                        }
                                    }
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Next Step (Re-analyze Screen)")
                            }
                        }
                    }

                    // Creation Dialog Box OR On-Top Summary
                    if (activeVertical != OverlayVertical.NAVIGATE && outputText.isNotBlank()) {
                        Card(
                            border = BorderStroke(
                                1.5.dp,
                                if (activeVertical == OverlayVertical.CREATE) Color(0xFFD97706) else Color(0xFFCBD5E1)
                            )
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = if (activeVertical == OverlayVertical.CREATE)
                                        "Creation Dialog · Ready to Insert"
                                    else
                                        "On-Top Summary",
                                    style = MaterialTheme.typography.labelLarge
                                )
                                OutlinedTextField(
                                    value = outputText,
                                    onValueChange = { outputText = it },
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(
                                        onClick = {
                                            val replaced = SaathiAccessibilityService.insertOrReplaceTextInActiveApp(
                                                this@FloatingAssistantService,
                                                outputText
                                            )
                                            if (!replaced) {
                                                val cb = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                                cb.setPrimaryClip(ClipData.newPlainText("Digital Saathi", outputText))
                                            }
                                            SaathiAccessibilityService.clearSelectedText()
                                            expanded = false
                                        }
                                    ) {
                                        Text("Insert & Collapse")
                                    }
                                    OutlinedButton(
                                        enabled = lastPrompt.isNotBlank() && !isLoading,
                                        onClick = { submitSpokenInstruction(lastPrompt) }
                                    ) {
                                        Text("Retry")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private fun buildNotification(): Notification {
        val channelId = "saathi_overlay_channel"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Digital Saathi Floating Bubble",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
        return NotificationCompat.Builder(this, channelId)
            .setContentTitle("Digital Saathi bubble active in background")
            .setContentText("Tap the floating bubble over any app to speak in real time.")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        super.onDestroy()
        serviceScope.cancel()
        voiceManager.destroy()
        ttsManager.shutdown()
        overlayView?.let { windowManager.removeView(it) }
    }

    companion object {
        private const val NOTIFICATION_ID = 1001
    }
}
