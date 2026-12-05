// Ported from https://github.com/ali2000hos/persian-writing (MIT License)
// Conservative, offline Persian copy-editing pass (paknevis-style).

(function (global) {
  'use strict';

  const ZWNJ = '\u200c';

  // Persian/Arabic letter class for JS (unlike Python \b, JS \b is ASCII-only).
  // Includes standard Persian letters (پ چ ژ گ ک ی هـ) and Arabic letters.
  const FA_LETTER = '[\\u0621-\\u064A\\u067E\\u0686\\u0698\\u06A9\\u06AF\\u06CC\\u06C0-\\u06C3\\u06D2\\u06D5]';
  const FA_WORD_END = '(?![\\u0621-\\u064A\\u067E\\u0686\\u0698\\u06A9\\u06AF\\u06CC\\u06C0-\\u06C3\\u06D2\\u06D5\\u200c\\w])';
  const FA_WORD_START = '(?:^|(?<=[\\s\\u200c.,،؛:!؟«»"\'()\\[\\]{}<>\\-–—/\\\\]))';

  const EN_TO_FA = {
    '0': '۰', '1': '۱', '2': '۲', '3': '۳', '4': '۴',
    '5': '۵', '6': '۶', '7': '۷', '8': '۸', '9': '۹',
  };
  const AR_TO_FA = {
    '٠': '۰', '١': '۱', '٢': '۲', '٣': '۳', '٤': '۴',
    '٥': '۵', '٦': '۶', '٧': '۷', '٨': '۸', '٩': '۹',
  };

  // Preserve أ and ؤ (standard in Persian: مؤلف، تأکید، سؤال).
  const ARABIC_TO_PERSIAN = {
    'ي': 'ی',
    'ك': 'ک',
    'إ': 'ا',
    'آ': 'آ',
    'ة': 'ه',
    '\u0670': '', // superscript alef
  };

  const COMPOUND_PREFIXES = ['فرا', 'باز', 'فرورد', 'وا'];
  const POSSESSIVES = ['ام', 'ات', 'اش', 'مان', 'تان', 'شان'];
  const LEXICAL_COMPARATIVES = new Set(['بهتر', 'بیشتر', 'کمتر', 'پیشتر', 'بدتر', 'مهتر', 'کهتر']);

  // ---------------------------------------------------------------------------
  // Protected regions (code blocks, tables, inline code, URLs, emails, versions)
  // ---------------------------------------------------------------------------
  const PROTECT_OPEN = '\uE000';
  const PROTECT_CLOSE = '\uE001';

  const PROTECTED_PATTERNS = [
    // Fenced code blocks
    /^[ \t]*(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?\n)??[ \t]*\1[^\n]*$/gm,
    // Markdown table rows
    /^[ \t]*\|.*$/gm,
    // Inline code
    /`[^`\n]+`/g,
    // English bibliography lines starting with [digit]
    /^[ \t]*\[\d+\]\s+[A-Za-z].*$/gm,
    // Full URLs
    /https?:\/\/[^\s)\]}>"'\u060c\u061b\u061f]+|www\.[^\s)\]}>"'\u060c\u061b\u061f]+/g,
    // Email addresses
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    // IBAN
    /\b[A-Z]{2}\d{2}[A-Za-z0-9]{12,30}\b/g,
    // International phone numbers with + or 00
    /(?<!\w)(?:\+\d{1,4}[-.\s]?(?:\(?\d{1,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{3,4}|00\d{2,4}[-.\s]?\d{3,4}[-.\s]?\d{3,4})\b/g,
    // DOIs
    /\b(?:doi:\s*)?10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/g,
    // English parenthetical citations (e.g. (Habermas, 1984: 86))
    /\([A-Za-z][^)\n]*\d{4}[^)\n]*\)/g,
    // Software versions (v1.28.2 or Python 3.11)
    /\b[vV]\d+(?:\.\d+)+(?:[a-zA-Z0-9_.-]*)\b/g,
    /\b[A-Za-z][A-Za-z0-9_.-]*[ \t:=]+\d+(?:\.\d+)+(?:[a-zA-Z0-9_.-]*)\b/g,
    // Alphanumeric hardware/model tokens (H100, WH-1000XM5, β1, X1)
    /\b[A-Za-z0-9]+-[A-Za-z0-9-]*\d+[A-Za-z0-9-]*\b/g,
    /\b[A-Za-z\u0370-\u03ff\u1f00-\u1fff]+[0-9]+[A-Za-z0-9]*\b/g,
    // HTTP status codes
    /\bHTTP\s+\d{3}\b/g,
    // Technical units
    /\b\d+(?:\.\d+)?\s*(?:mm|cm|m|km|kbps|Mbps|Gbps|kHz|MHz|GHz|ms|s|Mi|Gi|MB|GB)\b/g,
  ];

  function encodeIndex(i) {
    let s = '';
    let n = i + 1;
    while (n > 0) {
      const r = (n - 1) % 26;
      n = Math.floor((n - 1) / 26);
      s = String.fromCharCode(65 + r) + s;
    }
    return s;
  }

  function makePlaceholder(i, original) {
    const nlCount = (original.match(/\n/g) || []).length;
    return `${PROTECT_OPEN}${encodeIndex(i)}${'\n'.repeat(nlCount)}${PROTECT_CLOSE}`;
  }

  function protectRegions(text) {
    const tokens = [];
    let masked = text;
    for (const pattern of PROTECTED_PATTERNS) {
      masked = masked.replace(pattern, (match) => {
        const idx = tokens.length;
        tokens.push(match);
        return makePlaceholder(idx, match);
      });
    }
    return { masked, tokens };
  }

  function restoreRegions(text, tokens) {
    let out = text;
    for (let i = 0; i < tokens.length; i++) {
      out = out.split(makePlaceholder(i, tokens[i])).join(tokens[i]);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Editorial rules
  // ---------------------------------------------------------------------------
  function fixArabicChars(text) {
    return text.replace(/[يكإآة\u0670]/g, (ch) => ARABIC_TO_PERSIAN[ch] ?? ch);
  }

  function convertDigitsToFa(text) {
    // Preserve Unicode codepoint notation like U+06CC
    const codepointRe = /U\+[0-9A-Fa-f]{4,6}(?:\.\.)?/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = codepointRe.exec(text)) !== null) {
      out += text.slice(last, m.index).replace(/[0-9٠-٩]/g, (d) => EN_TO_FA[d] ?? AR_TO_FA[d] ?? d);
      out += m[0];
      last = m.index + m[0].length;
    }
    out += text.slice(last).replace(/[0-9٠-٩]/g, (d) => EN_TO_FA[d] ?? AR_TO_FA[d] ?? d);
    return out;
  }

  function fixPersianPunctuation(text) {
    // Thousands separator between digits -> U+066C
    text = text.replace(/(?<=[0-9۰-۹]),(?=[0-9۰-۹])/g, '\u066c');
    text = text.replace(/\?/g, '؟').replace(/;/g, '؛').replace(/,/g, '،');

    // Paired double quotes -> «...»
    let out = '';
    let openQuote = true;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') {
        out += openQuote ? '«' : '»';
        openQuote = !openQuote;
      } else {
        out += ch;
      }
    }

    // Single quotes '...' at start or after whitespace -> «...»
    out = out.replace(/(^|\s)'([^']+)'/g, '$1«$2»');
    return out;
  }

  const VERB_ZWNJ_RE = new RegExp(`${FA_WORD_START}(ن?می)[ \\t]+(${FA_LETTER}{2,})`, 'g');
  function fixZwnjVerbs(text) {
    return text.replace(VERB_ZWNJ_RE, `$1${ZWNJ}$2`);
  }

  const COMMON_STEMS =
    'گرفتن|گرفت|می‌گیرم|گرفته|برداشتن|گشتن|گشت|گشتم|نشست|نشستن|ایستاد|ایستادن|' +
    'آمد|آمدن|رفت|رفتن|داشت|داشتن|شد|شدن|کرد|کردن|زد|زدن|خورد|خوردن|' +
    'یافت|یافتن|گذاشت|گذاشتن|داد|دادن|گفت|گفتن|دید|دیدن|دانست|دانستن';
  const COMPOUND_VERB_RE = new RegExp(
    `${FA_WORD_START}(${COMPOUND_PREFIXES.join('|')})[ \\t]+(${COMMON_STEMS})${FA_WORD_END}`,
    'g'
  );
  function fixZwnjCompoundVerbs(text) {
    return text.replace(COMPOUND_VERB_RE, '$1$2');
  }

  const COORD_COMP_AHEAD_RE = new RegExp(`^[ \\t]+و[ \\t]+(${FA_LETTER}+)(?:[ \\t]+تر|\\u200cتر)${FA_WORD_END}`);
  const LEX_COMP_AHEAD_RE = new RegExp(`^[ \\t]+و[ \\t]+(${FA_LETTER}+)${FA_WORD_END}`);
  // Nouns that merely end in تر (not comparatives).
  const TAR_ENDING_NOUNS = new Set(['دفتر', 'دختر', 'کبوتر', 'چتر', 'شتر', 'بستر', 'اختر', 'انگشتر', 'استر', 'کتر', 'متر', 'ستر', 'پرستار', 'ابتر', 'لیتر', 'تئاتر', 'فیلتر', 'کامپیوتر']);

  function isCoordComparative(tail) {
    if (COORD_COMP_AHEAD_RE.test(tail)) return true;
    const m = tail.match(LEX_COMP_AHEAD_RE);
    if (!m) return false;
    const w = m[1];
    if (LEXICAL_COMPARATIVES.has(w)) return true;
    // Solid-written comparative: زیباتر، ساده‌تر (تر already attached)
    return w.length >= 4 && w.endsWith('تر') && !TAR_ENDING_NOUNS.has(w);
  }

  const PLURAL_RE = new RegExp(`(${FA_LETTER}+)[ \\t]+(ها(?:ی|یی)?)${FA_WORD_END}`, 'g');
  const SUPERLATIVE_RE = new RegExp(`(${FA_LETTER}{2,})[ \\t]+(ترین)${FA_WORD_END}`, 'g');
  const UNJOIN_TAR_RE = new RegExp(`(${FA_LETTER}+)${ZWNJ}تر[ \\t]+و[ \\t]+(${FA_LETTER}+)`, 'g');
  const JOIN_TAR_RE = new RegExp(`(${FA_LETTER}{2,})[ \\t]+تر${FA_WORD_END}`, 'g');

  function fixZwnjSuffixes(text) {
    text = text.replace(PLURAL_RE, `$1${ZWNJ}$2`);
    text = text.replace(SUPERLATIVE_RE, `$1${ZWNJ}$2`);

    text = text.replace(UNJOIN_TAR_RE, (match, w, tail) => {
      if (isCoordComparative(' و ' + tail)) return match;
      return `${w} تر و ${tail}`;
    });

    text = text.replace(JOIN_TAR_RE, (match, w, offset) => {
      const tail = text.slice(offset + match.length, offset + match.length + 40);
      if (tail.startsWith(' و ')) {
        return isCoordComparative(tail) ? `${w}${ZWNJ}تر` : match;
      }
      return `${w}${ZWNJ}تر`;
    });

    return text;
  }

  const POSSESSIVE_RE = new RegExp(
    `(${FA_LETTER}+?)[ \\t]+(${POSSESSIVES.join('|')})${FA_WORD_END}`,
    'g'
  );
  function fixZwnjPossessives(text) {
    return text.replace(POSSESSIVE_RE, `$1${ZWNJ}$2`);
  }

  function fixPunctuationSpacing(text) {
    text = text.replace(/[ \t]+([!?؟:;,؛،.])/g, '$1');
    text = text.replace(/([،؛:!?.])[ \t]{2,4}(?![ \t])/g, '$1 ');
    return text;
  }

  const EZAFE_RE = new RegExp(`([هة])(?:${ZWNJ}|[ \\t]+)ی${FA_WORD_END}`, 'g');
  function fixEzafe(text) {
    return text.replace(EZAFE_RE, '$1\u0654');
  }

  function fixEllipsis(text) {
    text = text.replace(/(?:\.\s*){2,}\./g, '…');
    text = text.replace(/\.{4,}/g, '…');
    text = text.replace(/\u2026{2,}/g, '…');
    return text;
  }

  function fixRepeatedPunctuation(text) {
    text = text.replace(/([!?؟])\1+/g, '$1');
    text = text.replace(/([،,.])\1+/g, '$1');
    return text;
  }

  function removeExtraSpaces(text) {
    const endsWithNewline = text.endsWith('\n');
    const lines = text.split('\n').map((line) => {
      const indent = line.match(/^[ \t]*/)[0];
      const body = line
        .slice(indent.length)
        .replace(/(?<![ \t])[ \t]{2,4}(?![ \t])/g, ' ')
        .replace(/[ \t]+$/, '');
      return body ? indent + body : '';
    });
    let out = lines.join('\n').trim();
    if (endsWithNewline && out.length > 0) out += '\n';
    return out;
  }

  function editPersian(text, options = {}) {
    if (typeof text !== 'string' || !text) return text;
    const protectCode = options.protectCode !== false;
    let tokens = [];
    let out = text;

    if (protectCode) {
      const res = protectRegions(out);
      out = res.masked;
      tokens = res.tokens;
    }

    out = fixArabicChars(out);
    out = convertDigitsToFa(out);
    out = fixPersianPunctuation(out);
    out = fixZwnjVerbs(out);
    out = fixZwnjSuffixes(out);
    out = fixZwnjPossessives(out);
    out = fixZwnjCompoundVerbs(out);
    out = fixPunctuationSpacing(out);
    out = fixEzafe(out);
    out = fixEllipsis(out);
    out = fixRepeatedPunctuation(out);
    out = removeExtraSpaces(out);

    if (protectCode) {
      out = restoreRegions(out, tokens);
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // DOM: clean the focused editable (textarea / input / contenteditable)
  // ---------------------------------------------------------------------------
  function isEditingHost(node) {
    if (!(node instanceof Element)) return false;
    if (node.matches('textarea')) return true;
    if (node.matches('input')) {
      const t = (node.type || 'text').toLowerCase();
      return ['text', 'search', ''].includes(t);
    }
    const ce = node.getAttribute('contenteditable');
    return ce === 'true' || ce === 'plaintext-only' || ce === '';
  }

  function getDeepActiveElement() {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  }

  function findEditingHost(el) {
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (isEditingHost(cur)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function setNativeInputValue(el, value) {
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function cleanupActiveEditor() {
    const host = findEditingHost(getDeepActiveElement());
    if (!host) return { status: 'no-target', changed: false };

    if (host.matches('textarea, input')) {
      const start = host.selectionStart ?? 0;
      const end = host.selectionEnd ?? 0;
      const hasSelection = start !== end;
      const source = hasSelection ? host.value.slice(start, end) : host.value;
      if (!source) return { status: 'empty', changed: false };

      const cleaned = editPersian(source);
      if (cleaned === source) return { status: 'cleaned', changed: false };

      host.focus();
      if (!hasSelection) host.setSelectionRange(0, host.value.length);
      const inserted = document.execCommand('insertText', false, cleaned);
      if (!inserted) {
        const nextVal = hasSelection
          ? host.value.slice(0, start) + cleaned + host.value.slice(end)
          : cleaned;
        setNativeInputValue(host, nextVal);
      }
      return { status: 'cleaned', changed: true };
    }

    const sel = window.getSelection();
    const selInHost = sel && sel.rangeCount > 0 && host.contains(sel.anchorNode);
    const hasSelection = selInHost && !sel.isCollapsed;
    const source = hasSelection ? sel.toString() : (host.innerText || host.textContent || '');
    if (!source.trim()) return { status: 'empty', changed: false };

    const cleaned = editPersian(source);
    if (cleaned === source) return { status: 'cleaned', changed: false };

    host.focus();
    if (!hasSelection && sel) {
      const range = document.createRange();
      range.selectNodeContents(host);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    const inserted = document.execCommand('insertText', false, cleaned);
    if (!inserted) {
      host.textContent = cleaned;
      host.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: cleaned }));
    }
    return { status: 'cleaned', changed: true };
  }

  global.PersianCleanup = {
    ZWNJ,
    editPersian,
    cleanupActiveEditor,
    fixArabicChars,
    convertDigitsToFa,
    fixPersianPunctuation,
    fixZwnjVerbs,
    fixZwnjSuffixes,
    fixZwnjPossessives,
    fixZwnjCompoundVerbs,
    fixPunctuationSpacing,
    fixEzafe,
    fixEllipsis,
    fixRepeatedPunctuation,
    removeExtraSpaces,
  };
})(typeof window !== 'undefined' ? window : globalThis);
