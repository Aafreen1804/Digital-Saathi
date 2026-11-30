package `in`.digitalsaathi.app.service

import android.accessibilityservice.AccessibilityService
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Rect
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class UiNodeSnapshot(
    val nodeId: String,
    val className: String,
    val text: String,
    val contentDesc: String,
    val clickable: Boolean,
    val editable: Boolean,
    val sensitive: Boolean,
    val bounds: Rect
)

data class SelectedTextContext(
    val selectedText: String,
    val fullNodeText: String,
    val selectionStart: Int,
    val selectionEnd: Int,
    val isEditable: Boolean,
    val packageName: String
)

/**
 * Background Accessibility Service that:
 * 1. Detects real-time text selection in ANY app (WhatsApp, Gmail, Chrome, LinkedIn, etc.).
 * 2. Replaces selected or focused text in-place (WisprFlow-style ACTION_SET_TEXT / ACTION_PASTE).
 * 3. Extracts structural UI hierarchy on demand while masking password, OTP, and PIN fields.
 */
class SaathiAccessibilityService : AccessibilityService() {

    companion object {
        private var instance: SaathiAccessibilityService? = null
        private var lastEditableNode: AccessibilityNodeInfo? = null

        private val _isConnected = MutableStateFlow(false)
        val isConnected: StateFlow<Boolean> = _isConnected.asStateFlow()

        private val _activePackage = MutableStateFlow("")
        val activePackage: StateFlow<String> = _activePackage.asStateFlow()

        private val _selectedText = MutableStateFlow<SelectedTextContext?>(null)
        val selectedText: StateFlow<SelectedTextContext?> = _selectedText.asStateFlow()

        fun clearSelectedText() {
            _selectedText.value = null
        }

        fun insertOrReplaceTextInActiveApp(context: Context, replacement: String): Boolean {
            val service = instance ?: return false
            val targetNode = lastEditableNode
                ?: service.rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
                ?: return false

            if (targetNode.isPassword) return false

            // 1. Try direct in-place replacement of selection or entire focused field
            val selectionCtx = _selectedText.value
            val updatedFullText = if (
                selectionCtx != null &&
                selectionCtx.isEditable &&
                selectionCtx.selectionStart >= 0 &&
                selectionCtx.selectionEnd > selectionCtx.selectionStart &&
                selectionCtx.selectionEnd <= selectionCtx.fullNodeText.length
            ) {
                selectionCtx.fullNodeText.substring(0, selectionCtx.selectionStart) +
                    replacement +
                    selectionCtx.fullNodeText.substring(selectionCtx.selectionEnd)
            } else {
                replacement
            }

            val args = Bundle().apply {
                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, updatedFullText)
            }
            if (targetNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) {
                return true
            }

            // 2. Fallback: copy to clipboard and dispatch ACTION_PASTE
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("Digital Saathi", replacement))
            return targetNode.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        }

        fun captureCurrentUiHierarchy(): List<UiNodeSnapshot> {
            val service = instance ?: return emptyList()
            val root = service.rootInActiveWindow ?: return emptyList()
            val collected = mutableListOf<UiNodeSnapshot>()
            traverseNode(root, collected, depth = 0)
            return collected
        }

        private fun traverseNode(
            node: AccessibilityNodeInfo,
            out: MutableList<UiNodeSnapshot>,
            depth: Int
        ) {
            if (depth > 18 || out.size >= 80) return

            val isSensitive = node.isPassword ||
                node.viewIdResourceName?.contains("otp", ignoreCase = true) == true ||
                node.viewIdResourceName?.contains("pin", ignoreCase = true) == true

            val rawText = if (isSensitive) "[PROTECTED_FIELD]" else node.text?.toString()?.trim().orEmpty()
            val desc = node.contentDescription?.toString()?.trim().orEmpty()
            val rect = Rect().apply { node.getBoundsInScreen(this) }

            if ((rawText.isNotEmpty() || desc.isNotEmpty() || node.isClickable || node.isEditable) &&
                rect.width() > 0 && rect.height() > 0
            ) {
                out.add(
                    UiNodeSnapshot(
                        nodeId = node.viewIdResourceName ?: "node_${out.size}",
                        className = node.className?.toString().orEmpty(),
                        text = rawText.take(180),
                        contentDesc = desc.take(120),
                        clickable = node.isClickable,
                        editable = node.isEditable,
                        sensitive = isSensitive,
                        bounds = rect
                    )
                )
            }

            for (i in 0 until node.childCount) {
                val child = node.getChild(i) ?: continue
                traverseNode(child, out, depth + 1)
            }
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        _isConnected.value = true
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        event ?: return
        val pkg = event.packageName?.toString().orEmpty()
        if (pkg.isNotBlank() && pkg != packageName) {
            _activePackage.value = pkg
        }

        val source = event.source
        if (source != null && source.isEditable && !source.isPassword) {
            lastEditableNode = source
        }

        if (event.eventType == AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED && source != null) {
            if (source.isPassword) return
            val fullText = source.text?.toString().orEmpty()
            val start = event.fromIndex.coerceIn(0, fullText.length)
            val end = event.toIndex.coerceIn(0, fullText.length)
            if (end > start) {
                val snippet = fullText.substring(start, end).trim()
                if (snippet.isNotEmpty()) {
                    _selectedText.value = SelectedTextContext(
                        selectedText = snippet,
                        fullNodeText = fullText,
                        selectionStart = start,
                        selectionEnd = end,
                        isEditable = source.isEditable,
                        packageName = pkg
                    )
                }
            }
        }
    }

    override fun onInterrupt() {
        _isConnected.value = false
    }

    override fun onDestroy() {
        super.onDestroy()
        instance = null
        lastEditableNode = null
        _isConnected.value = false
    }
}
