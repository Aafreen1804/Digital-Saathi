package `in`.digitalsaathi.app.engine

import `in`.digitalsaathi.app.service.SaathiAccessibilityService
import `in`.digitalsaathi.app.service.UiNodeSnapshot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class SaathiIntent { CREATE, UNDERSTAND, NAVIGATE }

data class NavigationStep(
    val stepNumber: Int,
    val instruction: String,
    val spokenInstruction: String,
    val targetNodeId: String?,
    val isSensitivePause: Boolean,
    val isComplete: Boolean
)

/**
 * App-Agnostic 10-Step Screen Intelligence Loop:
 * 1. Receive voice instruction (English, Hindi, Kannada, Tamil, Telugu, or mixed).
 * 2. Obtain user-consented screen context.
 * 3. Extract AccessibilityNodeInfo hierarchy (masking OTP/password/PIN fields).
 * 4. Capture compressed screenshot bitmap via MediaProjection when needed.
 * 5. Call secure backend (/api/saathi/navigate) powered by Gemini multimodal + Google Search grounding.
 * 6. Highlight target element & speak instruction via Android TextToSpeech.
 * 7. Wait for explicit user confirmation ("Next") before re-analyzing the updated screen.
 */
class NavigationEngine(
    private val backendClient: SaathiBackendClient
) {
    private val completedSteps = mutableListOf<String>()

    suspend fun analyzeNextStep(
        userGoal: String,
        preferredLanguage: String,
        screenshotBase64: String?
    ): Result<NavigationStep> = withContext(Dispatchers.IO) {
        val nodes: List<UiNodeSnapshot> = SaathiAccessibilityService.captureCurrentUiHierarchy()
        val activePkg = SaathiAccessibilityService.activePackage.value

        backendClient.requestNavigationStep(
            goal = userGoal,
            preferredLanguage = preferredLanguage,
            appPackage = activePkg,
            accessibilityNodes = nodes,
            screenshotBase64 = screenshotBase64,
            stepHistory = completedSteps.toList()
        ).onSuccess { step ->
            if (!step.isSensitivePause) {
                completedSteps.add("Step ${step.stepNumber}: ${step.instruction}")
            }
        }
    }

    fun resetSession() {
        completedSteps.clear()
    }
}

interface SaathiBackendClient {
    suspend fun requestNavigationStep(
        goal: String,
        preferredLanguage: String,
        appPackage: String,
        accessibilityNodes: List<UiNodeSnapshot>,
        screenshotBase64: String?,
        stepHistory: List<String>
    ): Result<NavigationStep>
}
