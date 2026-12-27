// 轻量运行时本地化：中文文案留在源码和 DOM 里作为默认语言；英文环境只替换
// UI 文本/提示属性，不改用户输入、题面、题解等数据。词典见 i18n.en.js。
import catalog from './i18n.en.js';

export const locale = /^zh(?:[-_]|$)/i.test(document.documentElement.lang || '')
  ? 'zh'
  : 'en';
export const isEnglish = locale === 'en';
export const intlLocale = isEnglish ? 'en-US' : 'zh-CN';
export const ui = (zh, en) => (isEnglish ? en : zh);

const normalized = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const exact = new Map();
for (const key of Object.keys(catalog.exact ?? {})) {
  const value = catalog.exact[key];
  if (typeof value !== 'string') continue;
  const clean = normalized(key);
  exact.set(clean, value);
  // 一些模板会单独渲染逗号后的分句；去掉前导标点后也要能查到。
  const clause = clean.replace(/^[，、；。：]\s*/, '');
  if (clause && !exact.has(clause)) exact.set(clause, value);
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = [];
for (const item of catalog.templates ?? []) {
  if (!item || typeof item.zh !== 'string' || typeof item.en !== 'string') continue;
  const source = normalized(item.zh);
  const parts = source.split(/\{\d+\}/);
  if (parts.length < 2) continue;
  patterns.push({
    regex: new RegExp(`^${parts.map(escapeRegExp).join('([\\s\\S]+?)')}$`),
    en: item.en,
    weight: parts.join('').length,
    takesSentencePunctuation: /[；。]/.test(source.replace(/\{\d+\}/g, '')),
  });
}
patterns.sort((a, b) => b.weight - a.weight);

/** 翻译一个完整句子/标签（用于 alert 或程序拼好的消息）。 */
export function translate(value, depth = 0) {
  if (!isEnglish || typeof value !== 'string') return value;
  const core = normalized(value);
  if (!core) return value;
  if (exact.has(core)) return exact.get(core);
  if (depth >= 4) return value;
  for (const pattern of patterns) {
    const match = core.match(pattern.regex);
    if (!match) continue;
    // 像「{0} {1} 题{2}」这样的短标签模板不能把整段多句摘要吞进一个占位符。
    if (
      !pattern.takesSentencePunctuation &&
      match.slice(1).some((capture) => /[；。]/.test(capture))
    ) {
      continue;
    }
    // Some server messages embed another localized sentence (a status suffix,
    // a rating delta, an error reason). Resolve those captures too so that a
    // success message never ends up half English and half Chinese.
    return pattern.en.replace(/\{(\d+)\}/g, (_, index) => translate(match[Number(index) + 1] ?? '', depth + 1));
  }
  return value;
}

// 文本节点首尾空白是排版的一部分（例如 "共 <b>3</b> 题" 被拆成多个节点），
// 翻译后要保留，否则相邻元素会粘在一起。
function translateTextNode(node) {
  const original = node.nodeValue;
  if (!original || !/[\u3400-\u9fff]/.test(original)) return;
  const lead = original.match(/^\s*/)[0];
  const trail = original.match(/\s*$/)[0];
  const translated = translate(original);
  if (translated === original) return;
  node.nodeValue = lead + translated + trail;
}

const ATTRIBUTES = [
  'title',
  'placeholder',
  'aria-label',
  'aria-description',
  'aria-valuetext',
  'alt',
  'data-tip',
  'data-tooltip',
  'data-placeholder',
];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA']);

function skipped(element) {
  return !element || SKIP_TAGS.has(element.tagName) || element.isContentEditable === true
    || Boolean(element.closest?.('[contenteditable]:not([contenteditable="false"]), [data-no-i18n]'));
}

function translateAttributes(element) {
  if (skipped(element)) return;
  for (const name of ATTRIBUTES) {
    if (!element.hasAttribute?.(name)) continue;
    const original = element.getAttribute(name);
    if (!original || !/[\u3400-\u9fff]/.test(original)) continue;
    const translated = translate(original);
    if (translated !== original) element.setAttribute(name, translated);
  }
  if (element.tagName === 'INPUT') {
    const type = String(element.type || '').toLowerCase();
    if (['button', 'submit', 'reset'].includes(type)) {
      const original = element.value;
      if (original && /[\u3400-\u9fff]/.test(original)) {
        const translated = translate(original);
        if (translated !== original) element.value = translated;
      }
    }
  }
}

function translateTree(root) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) {
    if (!skipped(root.parentElement)) translateTextNode(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE) {
    if (skipped(root)) return;
    translateAttributes(root);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!skipped(node.parentElement)) translateTextNode(node);
  }
  if (root.querySelectorAll) {
    for (const element of root.querySelectorAll('*')) translateAttributes(element);
  }
}

function applyMutations(records) {
  for (const record of records) {
    if (record.type === 'childList') {
      for (const node of record.addedNodes) translateTree(node);
    } else if (record.type === 'characterData') {
      if (!skipped(record.target.parentElement)) translateTextNode(record.target);
    } else if (record.type === 'attributes') {
      translateAttributes(record.target);
    }
  }
}

if (isEnglish) {
  const start = () => {
    if (!document.body) return;
    translateTree(document.body);
    translateAttributes(document.documentElement);
    if (document.title) {
      const translated = translate(document.title);
      if (translated !== document.title) document.title = translated;
    }
    new MutationObserver(applyMutations).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    });
    // 浏览器原生弹框不经过 DOM，只能在入口处翻译。
    const nativeAlert = window.alert.bind(window);
    const nativeConfirm = window.confirm.bind(window);
    const nativePrompt = window.prompt.bind(window);
    window.alert = (message) => nativeAlert(translate(String(message)));
    window.confirm = (message) => nativeConfirm(translate(String(message)));
    window.prompt = (message, fallback) => nativePrompt(translate(String(message)), fallback);
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
}

// 测试/调试只需要读；页面逻辑不依赖这个全局对象。
if (typeof window !== 'undefined') {
  window.__acmI18n = Object.freeze({ locale, translate });
}
