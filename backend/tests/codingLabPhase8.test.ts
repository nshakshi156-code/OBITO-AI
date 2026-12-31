import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildSandboxedPreviewHtml,
  formatCodeText,
  getLineNumbers,
  sanitizeNewFileName,
} from '../../services/coding/codingLabUtils';

describe('PHASE 8: Professional Coding Lab Utilities', () => {
  it('formats tabs to 2 spaces and trims trailing whitespace', () => {
    const res = formatCodeText('function x() {\t\n\treturn 1;   \n}\n\n');
    assert.equal(res.formatted, 'function x() {\n  return 1;\n}\n');
    assert.equal(res.lineCount, 3);
  });

  it('generates sequential line numbers', () => {
    assert.deepEqual(getLineNumbers('a\nb\nc'), [1, 2, 3]);
    assert.deepEqual(getLineNumbers(''), [1]);
  });

  it('validates new file names and blocks path traversal', () => {
    assert.deepEqual(sanitizeNewFileName(' utils.js '), { valid: true, name: 'utils.js' });
    assert.equal(sanitizeNewFileName('../hack.js').valid, false);
    assert.equal(sanitizeNewFileName('bad/name.py').valid, false);
    assert.equal(sanitizeNewFileName('').valid, false);
  });

  it('wraps HTML and CSS into a clean sandbox preview document', () => {
    const doc = buildSandboxedPreviewHtml('<h1>Hi</h1>', 'h1{color:red}');
    assert.ok(doc.includes('<style>h1{color:red}</style>'));
    assert.ok(doc.includes('<h1>Hi</h1>'));
  });
});
