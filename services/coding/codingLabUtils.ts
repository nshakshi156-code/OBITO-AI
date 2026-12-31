export interface SafeFormatResult {
  formatted: string;
  lineCount: number;
}

export function formatCodeText(source: string): SafeFormatResult {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n').map((line) => line.replace(/\t/g, '  ').replace(/\s+$/g, ''));
  const formatted = `${lines.join('\n').trimEnd()}\n`;
  return {
    formatted,
    lineCount: formatted.trimEnd().split('\n').length,
  };
}

export function getLineNumbers(source: string): number[] {
  const count = Math.max(1, source.split('\n').length);
  return Array.from({ length: count }, (_, i) => i + 1);
}

export function sanitizeNewFileName(rawName: string): { valid: true; name: string } | { valid: false; error: string } {
  const trimmed = rawName.trim();
  if (!trimmed) return { valid: false, error: 'File name cannot be empty.' };
  if (/[\\/:*?"<>|]/.test(trimmed) || trimmed.includes('..')) {
    return { valid: false, error: 'File name contains invalid path characters.' };
  }
  if (trimmed.length > 48) {
    return { valid: false, error: 'File name must be 48 characters or fewer.' };
  }
  return { valid: true, name: trimmed };
}

export function buildSandboxedPreviewHtml(html: string, css = ''): string {
  const safeStyle = css.trim() ? `<style>${css}</style>` : '';
  return `<!doctype html><html><head><meta charset="utf-8" />${safeStyle}</head><body style="margin:0;background:#120F1B;color:#F5F1FA;font-family:sans-serif;padding:12px;">${html}</body></html>`;
}
