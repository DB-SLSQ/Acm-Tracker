// 界面语言的唯一判定入口。显式覆盖 > 标准 locale 环境变量（POSIX 优先级）
// > 桌面系统语言 > Intl 探测。只有中文环境显示中文，其他环境回退英文。

export const LOCALES = ['zh', 'en'];
export const DEFAULT_LOCALE = 'en';

export function localeFromTag(tag) {
  return /^zh(?:[_.@-]|$)/i.test(String(tag ?? '').trim()) ? 'zh' : DEFAULT_LOCALE;
}

export function resolveLocale({ env = process.env, systemLocale } = {}) {
  const override = String(env.ACM_TRAINER_LANG ?? '').trim();
  if (override) return localeFromTag(override);

  // 与 POSIX 的优先级一致：LC_ALL 压过具体分类，LANG 只是最后的环境回退。
  // LANGUAGE 是 gettext 的消息语言列表；中文在前时仍按中文处理。
  for (const name of ['LC_ALL', 'LC_MESSAGES', 'LC_CTYPE', 'LANG']) {
    const value = String(env[name] ?? '').trim();
    if (value) return localeFromTag(value);
  }
  const language = String(env.LANGUAGE ?? '').split(':')[0]?.trim();
  if (language) return localeFromTag(language);

  if (String(systemLocale ?? '').trim()) return localeFromTag(systemLocale);
  try {
    return localeFromTag(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function htmlLang(locale) {
  return locale === 'zh' ? 'zh-CN' : 'en';
}
