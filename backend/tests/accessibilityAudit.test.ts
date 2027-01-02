import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  computeContrastRatio,
  getAccessibleTextStyle,
  MIN_TOUCH_TARGET_DP,
  passesWcagAA,
  SUPPORTED_LANGUAGES,
} from '../../constants/accessibility';

describe('UNIVERSAL STUDENT ACCESSIBILITY — WCAG AA & Preferences Audit', () => {
  it('passes WCAG AA contrast ratios for Obito theme & high contrast pairs', () => {
    // High contrast white on pure black = 21:1
    assert.equal(computeContrastRatio('#FFFFFF', '#000000'), 21);
    assert.equal(passesWcagAA('#FFFFFF', '#000000'), true);

    // Obito Nightfall primary text (#E2E8F0) on dark obsidian (#0B0F1A)
    assert.ok(computeContrastRatio('#E2E8F0', '#0B0F1A') >= 12);
    assert.equal(passesWcagAA('#E2E8F0', '#0B0F1A'), true);

    // White text on Akatsuki crimson button (#C81E3A)
    assert.equal(passesWcagAA('#FFFFFF', '#C81E3A'), true);

    // White text on Royal Violet active button (#5B21B6)
    assert.equal(passesWcagAA('#FFFFFF', '#5B21B6'), true);
  });

  it('includes Tamil, English, and additional Indian languages with speech codes', () => {
    const ids = SUPPORTED_LANGUAGES.map((l) => l.id);
    assert.ok(ids.includes('Tamil'));
    assert.ok(ids.includes('English'));
    assert.ok(ids.length >= 6);
    for (const lang of SUPPORTED_LANGUAGES) {
      assert.ok(lang.speechCode.endsWith('-IN'));
      assert.ok(lang.nativeLabel.length >= 1);
    }
  });

  it('enforces Android minimum 48dp touch target standard and dyslexia-friendly spacing', () => {
    assert.ok(MIN_TOUCH_TARGET_DP >= 48);

    const normal = getAccessibleTextStyle({ textScale: 1.0, dyslexiaFriendly: false, highContrast: false }, 14);
    const dyslexic = getAccessibleTextStyle({ textScale: 1.3, dyslexiaFriendly: true, highContrast: true }, 14);

    assert.equal(normal.letterSpacing, 0);
    assert.ok(dyslexic.fontSize > normal.fontSize);
    assert.ok(dyslexic.letterSpacing > 0.5);
    assert.ok(dyslexic.lineHeight > Math.round(dyslexic.fontSize * 1.55));
    assert.equal(dyslexic.color, '#FFFFFF');
  });
});
