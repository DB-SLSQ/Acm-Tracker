// 服务端英文回退。HTTP 错误、提示和首页 <html> 在保存 locale 后统一走这里，
// 不复制模板，也不改动中文模式。词典由 public 页面的英文 UI 词条和接口消息组成。
import catalog from './i18n.en.js';

const normalize = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const exact = new Map();
for (const [key, value] of Object.entries(catalog.messages ?? {})) {
  if (typeof value === 'string') exact.set(normalize(key), value);
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = [];
for (const item of catalog.templates ?? []) {
  if (!item || typeof item.zh !== 'string' || typeof item.en !== 'string') continue;
  const source = normalize(item.zh);
  const parts = source.split(/\{\d+\}/);
  if (parts.length < 2) continue;
  patterns.push({
    regex: new RegExp(`^${parts.map(escapeRegExp).join('([\\s\\S]+?)')}$`),
    en: item.en,
    weight: parts.join('').length,
  });
}
patterns.sort((a, b) => b.weight - a.weight);

function substitute(template, captures) {
  let index = 0;
  return template.replace(/\{\d+\}/g, () => captures[index++] ?? '');
}

function translateCore(message, depth) {
  const normalized = normalize(message);
  if (!normalized || !/[\u3400-\u9fff]/.test(normalized)) return message;
  if (exact.has(normalized)) return exact.get(normalized);
  for (const pattern of patterns) {
    const match = normalized.match(pattern.regex);
    if (!match) continue;
    // 外层句子翻译后，捕获到的嵌套错误（如「读取失败：<原因>」）也要翻译；
    // 路径、状态码和用户输入不在词典里，会原样保留。
    const captures = match.slice(1).map((part) => (depth < 4 ? translateCore(part, depth + 1) : part));
    return substitute(pattern.en, captures);
  }
  return message;
}

/** 将服务端返回给用户的消息翻成英文；中文模式/词典外的动态内容原样返回。 */
export function translateMessage(message, locale) {
  if (locale !== 'en' || typeof message !== 'string') return message;
  return translateCore(message, 0);
}

/** API 的人类可读提示放在固定的顶层字段里；不改 team/list 等嵌套的用户数据。 */
export function localizePayload(body, locale) {
  if (locale !== 'en' || !body || typeof body !== 'object' || Array.isArray(body)) return body;
  let localized = null;
  for (const key of ['error', 'message', 'hint', 'warning', 'note']) {
    if (typeof body[key] !== 'string') continue;
    const value = translateMessage(body[key], locale);
    if (value === body[key]) continue;
    if (!localized) localized = { ...body };
    localized[key] = value;
  }
  return localized ?? body;
}

/** 仅英文环境给首页改文档语言和标题；页面正文由 public/i18n.js 按同一语言处理。 */
export function localizeHtml(html, locale) {
  if (locale !== 'en') return html;
  return html
    .replace(/<html\b([^>]*?)\slang=(["'])zh-CN\2([^>]*)>/i, '<html$1 lang="en"$3>')
    .replace(/<title>[^<]*<\/title>/i, '<title>ACM Trainer</title>');
}
