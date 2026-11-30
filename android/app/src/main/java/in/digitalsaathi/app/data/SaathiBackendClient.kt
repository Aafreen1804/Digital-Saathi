package `in`.digitalsaathi.app.data

import `in`.digitalsaathi.app.BuildConfig
import `in`.digitalsaathi.app.engine.NavigationStep
import `in`.digitalsaathi.app.engine.SaathiBackendClient
import `in`.digitalsaathi.app.service.UiNodeSnapshot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class SaathiRespondResult(
    val intent: String,
    val title: String,
    val generatedContent: String,
    val spokenReply: String,
    val responseLanguage: String,
    val safetyWarning: String?
)

class HttpSaathiBackendClient : SaathiBackendClient {
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .build()

    private val jsonMedia = "application/json; charset=utf-8".toMediaType()
    private val baseUrl = BuildConfig.SAATHI_BACKEND_URL.trimEnd('/')

    suspend fun respond(
        instruction: String,
        preferredLanguage: String,
        modeHint: String = "auto",
        selectedText: String?,
        appContext: String,
        accessibilityNodes: List<UiNodeSnapshot>,
        screenshotBase64: String?
    ): Result<SaathiRespondResult> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = JSONObject().apply {
                put("instruction", instruction)
                put("preferredLanguage", preferredLanguage)
                put("modeHint", modeHint)
                if (!selectedText.isNullOrBlank()) put("selectedText", selectedText)
                put("appContext", appContext)
                put("accessibilityNodes", nodesToJson(accessibilityNodes))
                if (!screenshotBase64.isNullOrBlank()) put("screenshotBase64", screenshotBase64)
            }

            val req = Request.Builder()
                .url("$baseUrl/api/saathi/respond")
                .post(payload.toString().toRequestBody(jsonMedia))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                val json = JSONObject(raw)
                if (!res.isSuccessful) {
                    error(json.optString("error", "Backend error ${res.code}"))
                }
                SaathiRespondResult(
                    intent = json.optString("intent", "UNDERSTAND"),
                    title = json.optString("title", "Digital Saathi"),
                    generatedContent = json.optString("generatedContent", ""),
                    spokenReply = json.optString("spokenReply", ""),
                    responseLanguage = json.optString("responseLanguage", preferredLanguage),
                    safetyWarning = json.optString("safetyWarning").takeIf { it.isNotBlank() }
                )
            }
        }
    }

    suspend fun requestNavigationStepWithChat(
        goal: String,
        preferredLanguage: String,
        appPackage: String,
        accessibilityNodes: List<UiNodeSnapshot>,
        screenshotBase64: String?,
        stepHistory: List<String>,
        followUpQuestion: String? = null,
        chatHistory: List<Pair<String, String>> = emptyList()
    ): Result<NavigationStep> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = JSONObject().apply {
                put("goal", goal)
                put("preferredLanguage", preferredLanguage)
                put("appContextHint", appPackage)
                put("accessibilityNodes", nodesToJson(accessibilityNodes))
                if (!screenshotBase64.isNullOrBlank()) put("screenshotBase64", screenshotBase64)
                put("stepHistory", JSONArray(stepHistory))
                if (!followUpQuestion.isNullOrBlank()) put("followUpQuestion", followUpQuestion)
                if (chatHistory.isNotEmpty()) {
                    put(
                        "conversationHistory",
                        JSONArray().apply {
                            chatHistory.forEach { (role, text) ->
                                put(JSONObject().apply {
                                    put("role", role)
                                    put("text", text)
                                })
                            }
                        }
                    )
                }
                put("useWebResearch", true)
            }

            val req = Request.Builder()
                .url("$baseUrl/api/saathi/navigate")
                .post(payload.toString().toRequestBody(jsonMedia))
                .build()

            client.newCall(req).execute().use { res ->
                val raw = res.body?.string().orEmpty()
                val json = JSONObject(raw)
                if (!res.isSuccessful) {
                    error(json.optString("error", "Navigation error ${res.code}"))
                }
                NavigationStep(
                    stepNumber = json.optInt("stepNumber", 1),
                    instruction = json.optString("instruction", ""),
                    spokenInstruction = json.optString("spokenInstruction", ""),
                    targetNodeId = json.optString("targetNodeId").takeIf { it.isNotBlank() },
                    isSensitivePause = json.optString("actionType") == "sensitive_pause",
                    isComplete = json.optBoolean("isTaskComplete", false)
                )
            }
        }
    }

    override suspend fun requestNavigationStep(
        goal: String,
        preferredLanguage: String,
        appPackage: String,
        accessibilityNodes: List<UiNodeSnapshot>,
        screenshotBase64: String?,
        stepHistory: List<String>
    ): Result<NavigationStep> = requestNavigationStepWithChat(
        goal = goal,
        preferredLanguage = preferredLanguage,
        appPackage = appPackage,
        accessibilityNodes = accessibilityNodes,
        screenshotBase64 = screenshotBase64,
        stepHistory = stepHistory
    )

    private fun nodesToJson(nodes: List<UiNodeSnapshot>): JSONArray {
        return JSONArray().apply {
            nodes.forEach { n ->
                put(
                    JSONObject().apply {
                        put("nodeId", n.nodeId)
                        put("className", n.className)
                        put("text", n.text)
                        put("contentDesc", n.contentDesc)
                        put("clickable", n.clickable)
                        put("editable", n.editable)
                        put("sensitive", n.sensitive)
                        put(
                            "bounds",
                            JSONObject().apply {
                                put("x", n.bounds.left)
                                put("y", n.bounds.top)
                                put("width", n.bounds.width())
                                put("height", n.bounds.height())
                            }
                        )
                    }
                )
            }
        }
    }
}
