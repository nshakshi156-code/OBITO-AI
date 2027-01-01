/**
 * Separates visual display text from natural spoken text for OBITO LIVE TTS.
 * Preserves mathematical & scientific meaning while avoiding reading raw markdown/punctuation.
 */
export function formatTextForSpeech(raw: string): string {
  if (!raw) return '';

  let text = raw;

  // Replace fenced code blocks with a concise verbal cue
  text = text.replace(/```[\s\S]*?```/g, ' I have shown the code example on your screen. ');

  // Remove URLs
  text = text.replace(/https?:\/\/\S+/g, ' link ');

  // Common formulas & scientific notation
  text = text
    .replace(/E\s*=\s*mc²/gi, 'E equals m c squared')
    .replace(/H₂O/g, 'H two O')
    .replace(/CO₂/g, 'C O two')
    .replace(/O₂/g, 'O two')
    .replace(/C₆H₁₂O₆/g, 'glucose')
    .replace(/a²\s*\+\s*b²\s*=\s*c²/gi, 'a squared plus b squared equals c squared')
    .replace(/²/g, ' squared')
    .replace(/³/g, ' cubed')
    .replace(/√/g, ' square root of ')
    .replace(/π/g, ' pi ')
    .replace(/≠/g, ' not equal to ')
    .replace(/≈/g, ' approximately ')
    .replace(/≤/g, ' less than or equal to ')
    .replace(/≥/g, ' greater than or equal to ')
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/→/g, ' gives ')
    .replace(/∝/g, ' is proportional to ');

  // Strip markdown formatting symbols
  text = text
    .replace(/[*_`~#>]/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Keep spoken chunk concise for long educational responses
  if (text.length > 900) {
    text = `${text.slice(0, 900)}. You can read the rest on your screen.`;
  }

  return text;
}
