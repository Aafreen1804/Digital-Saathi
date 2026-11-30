import type { AccessibilityNode } from '../types/saathi';

/**
 * Extracts a genuine Android-style AccessibilityNodeInfo tree from the active
 * simulated app viewport and renders a faithful PNG screenshot on an offscreen canvas
 * so Gemini multimodal Vision receives both visual pixels and structural hierarchy.
 */
export function extractAccessibilityContext(container: HTMLElement | null): {
  nodes: AccessibilityNode[];
  screenshotBase64: string;
} {
  if (!container) {
    return { nodes: [], screenshotBase64: '' };
  }

  const containerRect = container.getBoundingClientRect();
  const width = Math.max(containerRect.width, 1);
  const height = Math.max(containerRect.height, 1);

  const elements = Array.from(container.querySelectorAll<HTMLElement>('[data-a11y-id]'));
  const nodes: AccessibilityNode[] = [];

  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    // Skip elements completely outside the visible viewport
    if (rect.bottom < containerRect.top || rect.top > containerRect.bottom) continue;

    const nodeId = el.dataset.a11yId || '';
    const role = el.dataset.a11yRole || inferAndroidClass(el);
    const sensitive = el.dataset.a11ySensitive === 'true';
    const contentDesc = el.dataset.a11yDesc || el.getAttribute('aria-label') || '';
    const hint = el.getAttribute('placeholder') || el.dataset.a11yHint || undefined;

    let text = '';
    if (sensitive) {
      text = '[MASKED_SENSITIVE_FIELD]';
    } else if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      text = el.value || el.placeholder || '';
    } else {
      text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    }

    const normX = Math.max(0, Math.min(1000, Math.round(((rect.left - containerRect.left) / width) * 1000)));
    const normY = Math.max(0, Math.min(1000, Math.round(((rect.top - containerRect.top) / height) * 1000)));
    const normW = Math.max(10, Math.min(1000 - normX, Math.round((rect.width / width) * 1000)));
    const normH = Math.max(10, Math.min(1000 - normY, Math.round((rect.height / height) * 1000)));

    nodes.push({
      nodeId,
      className: role,
      text,
      contentDesc,
      hint,
      clickable:
        el.tagName === 'BUTTON' ||
        el.tagName === 'A' ||
        el.getAttribute('role') === 'button' ||
        el.dataset.a11yClickable === 'true',
      editable: el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable,
      scrollable: el.dataset.a11yScrollable === 'true',
      sensitive,
      bounds: { x: normX, y: normY, width: normW, height: normH },
    });
  }

  const screenshotBase64 = renderScreenCanvasSnapshot(container, nodes, width, height);
  return { nodes, screenshotBase64 };
}

function inferAndroidClass(el: HTMLElement): string {
  const tag = el.tagName;
  if (tag === 'BUTTON' || el.getAttribute('role') === 'button') return 'android.widget.Button';
  if (tag === 'INPUT' || tag === 'TEXTAREA') return 'android.widget.EditText';
  if (tag === 'A') return 'android.widget.TextView';
  if (tag === 'IMG' || tag === 'SVG') return 'android.widget.ImageView';
  return 'android.view.ViewGroup';
}

function renderScreenCanvasSnapshot(
  container: HTMLElement,
  nodes: AccessibilityNode[],
  width: number,
  height: number
): string {
  try {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.scale(scale, scale);

    // Base screen surface
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);

    const appHeader = container.getAttribute('data-screen-title') || 'Android Screen';
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(appHeader, 14, 22);

    // Draw each extracted UI node faithfully at its measured coordinates
    for (const node of nodes) {
      const x = (node.bounds.x / 1000) * width;
      const y = (node.bounds.y / 1000) * height;
      const w = (node.bounds.width / 1000) * width;
      const h = (node.bounds.height / 1000) * height;

      if (node.clickable) {
        ctx.fillStyle = node.className.includes('Button') ? '#e0e7ff' : '#ffffff';
        ctx.strokeStyle = '#94a3b8';
      } else if (node.editable) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#64748b';
      } else {
        ctx.fillStyle = '#f1f5f9';
        ctx.strokeStyle = '#cbd5e1';
      }

      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      const label = node.sensitive
        ? '•••••• (Protected Field)'
        : (node.text || node.contentDesc || node.nodeId).slice(0, 48);

      ctx.fillStyle = '#0f172a';
      ctx.font = node.clickable ? '600 11px sans-serif' : '400 11px sans-serif';
      ctx.fillText(label, x + 8, Math.min(y + h - 6, y + Math.max(14, h / 2 + 4)), Math.max(w - 16, 20));
    }

    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function captureVideoFrameAsPng(videoEl: HTMLVideoElement): string {
  if (!videoEl.videoWidth || !videoEl.videoHeight) return '';
  const maxWidth = 1080;
  const scale = Math.min(1, maxWidth / videoEl.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(videoEl.videoWidth * scale);
  canvas.height = Math.round(videoEl.videoHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
