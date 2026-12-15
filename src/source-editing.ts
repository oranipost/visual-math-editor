const DELIMITER_PAIRS: Readonly<Record<string, string>> = {
  '{': '}',
  '(': ')',
  '[': ']',
};

const CLOSING_DELIMITERS = new Set(Object.values(DELIMITER_PAIRS));
const AUTO_CLOSE_FOLLOWERS = new Set(['', ' ', '\t', '\r', '\n', ')', ']', '}', ',', ';', '^', '_']);

export interface SourceDelimiterEdit {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

function hasOddTrailingBackslashes(text: string, index: number): boolean {
  let count = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i--) count++;
  return count % 2 === 1;
}

/**
 * Pure delimiter auto-pairing, selection wrapping, overtype, and empty-pair backspace
 * for the LaTeX / Hybrid source textarea. Returns `undefined` for default input handling.
 */
export function computeSourceDelimiterEdit(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  key: string,
): SourceDelimiterEdit | undefined {
  if (selectionStart < 0 || selectionEnd < selectionStart || selectionEnd > value.length) return undefined;

  if (Object.hasOwn(DELIMITER_PAIRS, key)) {
    const close = DELIMITER_PAIRS[key];
    if (selectionStart < selectionEnd) {
      const selected = value.slice(selectionStart, selectionEnd);
      return {
        value: value.slice(0, selectionStart) + key + selected + close + value.slice(selectionEnd),
        selectionStart: selectionStart + 1,
        selectionEnd: selectionEnd + 1,
      };
    }
    if (hasOddTrailingBackslashes(value, selectionStart)) return undefined;
    const nextChar = value[selectionEnd] ?? '';
    if (!AUTO_CLOSE_FOLLOWERS.has(nextChar)) return undefined;
    return {
      value: value.slice(0, selectionStart) + key + close + value.slice(selectionEnd),
      selectionStart: selectionStart + 1,
      selectionEnd: selectionStart + 1,
    };
  }

  if (CLOSING_DELIMITERS.has(key) && selectionStart === selectionEnd) {
    if (!hasOddTrailingBackslashes(value, selectionStart) && value[selectionEnd] === key) {
      return {
        value,
        selectionStart: selectionStart + 1,
        selectionEnd: selectionStart + 1,
      };
    }
    return undefined;
  }

  if (key === 'Backspace' && selectionStart === selectionEnd && selectionStart > 0) {
    const prevChar = value[selectionStart - 1];
    const nextChar = value[selectionStart];
    if (
      Object.hasOwn(DELIMITER_PAIRS, prevChar)
      && DELIMITER_PAIRS[prevChar] === nextChar
      && !hasOddTrailingBackslashes(value, selectionStart - 1)
    ) {
      return {
        value: value.slice(0, selectionStart - 1) + value.slice(selectionStart + 1),
        selectionStart: selectionStart - 1,
        selectionEnd: selectionStart - 1,
      };
    }
  }

  return undefined;
}
