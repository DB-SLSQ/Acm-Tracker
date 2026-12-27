import { intlLocale, isEnglish, translate, ui } from './i18n.js';
import {
  buildSchedule,
  dateKey,
  heatmapWeeks,
  layoutWithPins,
  monthMatrix,
  parseDateKey,
  todayOverview,
  WEEKDAY_LABELS,
} from './schedule.js';

const state = {
  handle: '',
  target: 1800,
  weekly: 10,
  planData: null,
  done: new Set(),
  virtual: null,
  reviewId: 0,
  hasSavedTarget: false,
  // 外观
  theme: 'dark',
  palette: 'green',
  // 左侧菜单栏宽度（px；null = 用默认值 SIDE_W_DEFAULT）
  sidebarWidth: null,
  // 日程
  restDays: [],
  dayOff: {},
  planProblems: [],
  schedule: null,
  // 已经钉死的日子（日期 → 那天的题）。存库里，重排时原样搬过来，
  // 只有「重新生成计划」才会把今天以后的钉子拔掉。
  pinnedDays: {},
  // 上一次同步给服务端的钉子签名，没变就不重复写库
  pinSignature: '',
  // AI 题解：题号 → { idea, code, lang, model, fromStatement }
  solutions: new Map(),
  // 正在生成的题号（按钮显示成「生成中…」）
  solutionBusy: new Set(),
  // AI 接口配置。Key 的明文不回浏览器，只回「配没配」和末四位。
  ai: { baseUrl: null, model: null, lang: 'cpp', keySet: false, keyHint: null },
  // 计划定下来的那天。日程和「今天」卡片都以它为锚点，
  // 这样每天的题是固定的，勾掉一题不会让后面的题往前顶。
  planStart: null,
  calCursor: null,
  selectedDate: null,
  // 热力图
  activity: null,
  heatmapYear: new Date().getFullYear(),
  heatmapMetric: 'solved',
  // 被整个隐藏的模块
  hiddenModules: [],
  // 当前打开的页面（左边菜单点了就切）和已经拿到数据的页面
  view: 'panel-overview',
  readyView: new Set(),
  // 最近一次「检查更新」的结果（启动时静默问一次，也可手动问）
  update: null,
  // 列表密度：紧凑模式
  compact: false,
  // 做题手感反馈：key -> feel；以及最近一次拉回来的复盘/热身数据
  feedback: new Map(),
  warmup: null,
  retro: null,
  extraTasks: {},
  // 当前 rating：题库页「按我的水平推荐」要用
  rating: null,
  // Codeforces 那一坨原始数据（过题数、最高分…），顶栏爬升轨道和平台战绩都读它
  user: null,
  // 其他平台
  nowcoderUid: null,
  // 比赛日历：当前筛选的来源 + 最近一次拿到的数据
  calendarSource: 'all',
  calendarData: null,
  // 今日卡片是否显示「补一个方向」（设置里能关）
  extraAxis: true,
  // AtCoder：用户名 + 训练计划里要不要混 AtCoder 的题
  atcoderUid: null,
  atcoderInPlan: false,
  // 洛谷题要不要进训练计划
  luoguInPlan: false,
  // Codeforces 参不参与。默认参与，取消后名额让给别的平台
  cfInPlan: true,
  // 打卡提醒
  remindAt: null,
  remindLast: null,
  reminderBanner: null,
  // 补题队列
  review: [],
  reviewSort: 'stale',
  // 补题队列里被隐藏的题数（题库里查不到的，只报个数）
  reviewMissing: 0,
  // 待补题：自己攒的清单（手加 + 自动收进来的没做完的）
  makeup: {
    loaded: false,
    items: [],
    status: 'todo',
    editing: false,
    // 自动收题只在「需要收的内容变了」时才打一次接口，避免每次重排日程都发请求
    collectedSig: null,
    collectedCount: 0,
  },
  // 成长报告
  growth: null,
  // 多账号
  handles: [],
  compare: null,
  compareOther: null,
  // 手动塞进某天的补题：{ 'YYYY-MM-DD': [题目] }
  extras: {},
  platforms: [],
  // 洛谷镜像的 CF 题号集合，用来标记「这题你在洛谷做过」
  luoguKeys: new Set(),
  // 洛谷题库的抓取摘要（抓了几道、抽了哪几页）
  luoguCatalog: null,
  // 训练计划里是否隐藏标签（有些人喜欢不看标签自己想）
  hideTags: false,
  // 做题记录
  blocked: [],
  solved: [],
  solvedTotal: 0,
  // 团队训练：队伍列表、当前选中的队伍、队伍详情（成员+总览）、分工与排题结果
  team: {
    loaded: false,
    teams: [],
    current: null,
    detail: null,
    plan: null,
    perMember: 6,
    target: 1900,
    busy: false,
    error: null,
    // 手动改分工时的草稿：axis -> { main, sub }。dirty 为 true 时出现保存/取消
    assignDraft: null,
    assignDirty: false,
  },
  // VP 查询：QOJ + CF 的区域赛列表（服务端缓存 24h）
  vp: {
    items: null,
    loading: false,
    error: null,
    cached: false,
    fetchedAt: null,
    query: '',
  },
  // 区域赛备赛：比赛清单 + AI 给的方案（都按账号存在服务端）
  prep: {
    loaded: false,
    contests: [],
    plan: null,
    goal: 'silver',
    aiKeySet: false,
    error: null,
    busy: false,
  },
};

const PREP_GOAL_LABELS = { bronze: '稳铜', silver: '冲银', gold: '冲金' };

const THEME_LABELS = { dark: '暗色', light: '亮色', gray: '灰色', eye: '护眼' };
const PALETTE_LABELS = { green: '绿', blue: '蓝', pink: '粉', orange: '橙', purple: '紫' };
const PALETTE_COLORS = {
  green: ['#46695a', '#3a8a5e', '#2aa862', '#12c46e'],
  blue: ['#44607e', '#3a7ab0', '#2b95da', '#14aef7'],
  pink: ['#7d5a6d', '#ac6089', '#d664a4', '#f25fbb'],
  orange: ['#7d6349', '#ad7539', '#d9902b', '#f5a81b'],
  purple: ['#5d5878', '#7a5cb0', '#9260dd', '#a866ff'],
};

const $ = (id) => document.getElementById(id);

/**
 * Codeforces 的官方 tag 全是英文，界面上直接显示英文对中文用户不友好。
 * 这里把 37 个官方 tag 全部译成中文；鼠标悬停在标签上还能看到英文原文，
 * 方便去 Codeforces 上按 tag 搜题。表里没有的（平台自己加的标签）原样显示。
 */
const TAG_ZH = {
  implementation: '模拟与实现',
  'brute force': '暴力枚举',
  sortings: '排序',
  'expression parsing': '表达式解析',
  schedules: '调度',
  'data structures': '数据结构',
  dsu: '并查集',
  hashing: '哈希',
  'divide and conquer': '分治',
  graphs: '图论',
  'graph matchings': '图匹配',
  trees: '树',
  'dfs and similar': 'DFS 与遍历',
  'shortest paths': '最短路',
  flows: '网络流',
  '2-sat': '2-SAT',
  dp: '动态规划',
  'meet-in-the-middle': '折半搜索',
  math: '数学',
  'number theory': '数论',
  combinatorics: '组合数学',
  geometry: '计算几何',
  // Codeforces 把这个标签从 probabilistic 改名成了 probabilities，
  // 两个都留着：旧缓存里的题还是前一个写法。
  probabilities: '概率与期望',
  probabilistic: '概率与期望',
  matrices: '矩阵运算',
  'chinese remainder theorem': '中国剩余定理',
  fft: '快速傅里叶变换',
  games: '博弈论',
  'ternary search': '三分查找',
  strings: '字符串',
  'string suffix structures': '后缀结构',
  'binary search': '二分查找',
  'constructive algorithms': '构造',
  interactive: '交互题',
  communication: '通信题',
  greedy: '贪心',
  'two pointers': '双指针',
  bitmasks: '位运算',
  'sqrt decomposition': '根号分治',
};

/** 单个 tag 的中文名。 */
function tagZh(tag) {
  return TAG_ZH[tag] ?? tag;
}

/** 把一组 tag 渲染成中文标签，悬停能看到原文。 */
function tagSpans(tags, limit = 3) {
  return (tags ?? [])
    .slice(0, limit)
    .map((tag) => `<span title="${escapeHtml(tag)}">${escapeHtml(tagZh(tag))}</span>`)
    .join('、');
}

const RANK_STOPS = [
  [1200, '#b9b9b9'],
  [1400, '#6dd36d'],
  [1600, '#57c8c8'],
  [1900, '#6a9dff'],
  [2100, '#c39bff'],
  [2400, '#ffb454'],
  [2600, '#ff7676'],
  [3000, '#ff4d4d'],
  [Infinity, '#b30000'],
];

function ratingColor(rating) {
  if (rating == null) return '#6b7280';
  for (const [limit, color] of RANK_STOPS) if (rating < limit) return color;
  return '#b30000';
}

function ratingBadge(rating) {
  if (rating == null) return '<span class="subtle">未定级</span>';
  return `<span class="rating-badge" style="background:${ratingColor(rating)}">${rating}</span>`;
}

let statusTimer = null;

function setStatus(text, { busy = false } = {}) {
  const el = $('status');
  el.textContent = text;
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }
  if (!busy) return;

  const startedAt = Date.now();
  statusTimer = setInterval(() => {
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    el.textContent = `${text}（已等待 ${seconds} 秒）`;
  }, 1000);
}

async function getJson(url) {
  const response = await fetch(url);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `请求失败（HTTP ${response.status}）`);
  return payload;
}

// method 默认 POST；题单的「移除/删除」走 DELETE，其它调用不用改
async function postJson(url, body, method = 'POST') {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `请求失败（HTTP ${response.status}）`);
  return payload;
}

/**
 * 保存设置到本地数据库。
 * 不能用浏览器的 localStorage：桌面版每次启动端口随机，存储按「地址+端口」
 * 隔离，重启就丢。所以由服务端记住，网页版和桌面版行为一致。
 */
function saveSettings(patch) {
  // 带上当前账号：平台 UID 的保存会同时记到这个账号名下（platform_bindings），
  // 这样切换队员账号时各平台绑定互不覆盖
  const body = { ...patch };
  if (state.handle && body.handle === undefined) body.handle = state.handle;
  postJson('/api/settings', body).catch(() => {
    /* 静默失败：记不住设置不该影响正常使用 */
  });
}

/** 外观写在 <html> 上，CSS 按属性切换整套颜色变量。 */
function applyAppearance() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.palette = state.palette;
  // 左边菜单底部和设置页各有一组，同步高亮
  document.querySelectorAll('.theme-btn[data-theme-value]').forEach((button) => {
    button.classList.toggle('active', button.dataset.themeValue === state.theme);
  });
}

function bindAppearance() {
  const onClick = (event) => {
    const button = event.target.closest('[data-theme-value]');
    if (!button) return;
    state.theme = button.dataset.themeValue;
    applyAppearance();
    saveSettings({ theme: state.theme });
    if (state.activity) renderHeatmap();
  };
  // 侧栏那组一直存在；设置页那组在面板里，一起绑上
  $('theme-switch')?.addEventListener('click', onClick);
  $('theme-switch-settings')?.addEventListener('click', onClick);
}

/* ---------- 侧栏宽度：可拖 ---------- */

const SIDE_W_MIN = 96;
const SIDE_W_MAX = 320;
const SIDE_W_DEFAULT = 132;
// 超过这个宽度就翻成「宽态」：每格从「图标在上、字在下」改成横向一排
const SIDE_W_WIDE = 176;

/** 把宽度夹进合法区间，写到 <html> 的 --side-w 上，返回实际生效的值。 */
function applySideWidth(width) {
  const value = Math.round(
    Math.min(SIDE_W_MAX, Math.max(SIDE_W_MIN, Number(width) || SIDE_W_DEFAULT)),
  );
  document.documentElement.style.setProperty('--side-w', `${value}px`);
  if (value >= SIDE_W_WIDE) document.documentElement.dataset.sideWide = '1';
  else delete document.documentElement.dataset.sideWide;
  return value;
}

/** 侧栏右边缘那条竖线：按住左右拉改宽度，松手存一次，双击回默认。 */
function bindSideResizer() {
  const handle = $('side-resizer');
  const sidebar = $('sidebar');
  if (!handle || !sidebar) return;

  let dragging = false;
  let startX = 0;
  let startWidth = 0;

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    dragging = true;
    startX = event.clientX;
    startWidth = sidebar.getBoundingClientRect().width;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      /* 指针已经失效（或事件是合成出来的）时忽略，不影响拖动 */
    }
    document.body.classList.add('resizing-side');
    event.preventDefault();
  });

  handle.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    state.sidebarWidth = applySideWidth(startWidth + (event.clientX - startX));
  });

  const finish = (event) => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('resizing-side');
    try {
      handle.releasePointerCapture(event.pointerId);
    } catch {
      /* 指针已经没了也无所谓 */
    }
    saveSettings({ sidebarWidth: state.sidebarWidth });
  };
  handle.addEventListener('pointerup', finish);
  handle.addEventListener('pointercancel', finish);

  handle.addEventListener('dblclick', () => {
    state.sidebarWidth = applySideWidth(SIDE_W_DEFAULT);
    saveSettings({ sidebarWidth: state.sidebarWidth });
  });
}

function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${pad(minutes)}:${pad(seconds % 60)}`;
}

function formatLocalDate(epochSeconds) {
  return new Date(epochSeconds * 1000).toLocaleDateString(intlLocale, {
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  });
}

function formatLocalTime(epochSeconds) {
  return new Date(epochSeconds * 1000).toLocaleTimeString(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatSpan(seconds) {
  if (seconds == null) return '—';
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes} 分 ${seconds % 60} 秒`
    : `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

function countdownText(startSeconds, durationSeconds) {
  const now = Date.now() / 1000;
  if (now < startSeconds) {
    const diff = Math.round(startSeconds - now);
    const days = Math.floor(diff / 86400);
    const hours = Math.floor((diff % 86400) / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    if (days > 0) return `还有 ${days} 天 ${hours} 小时`;
    if (hours > 0) return `还有 ${hours} 小时 ${minutes} 分`;
    return `还有 ${minutes} 分钟`;
  }
  if (now < startSeconds + durationSeconds) return '正在进行';
  return '已结束';
}

/**
 * 提示信息。以前只写进「账号」页那一行小字里——换成左边菜单分页之后，
 * 你在别的页面上就完全看不到错误了，所以现在同步弹一个浮层提示。
 */
function showHint(message, isError = false, action = null) {
  const el = $('handle-hint');
  if (el) {
    el.textContent = message;
    el.classList.toggle('error', isError);
  }
  toast(message, { error: isError, action });
}

/** 右下角浮层提示；带 action 时给一个按钮（比如「重试」）。 */
function toast(message, { error = false, action = null, timeout = 6000 } = {}) {
  const box = $('toast-box');
  if (!box) return;
  const item = document.createElement('div');
  item.className = `toast${error ? ' error' : ''}`;
  const text = document.createElement('span');
  text.textContent = message;
  item.appendChild(text);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      item.remove();
      action.run();
    });
    item.appendChild(button);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.textContent = '✕';
  close.title = '关掉';
  close.addEventListener('click', () => item.remove());
  item.appendChild(close);
  box.appendChild(item);
  if (timeout) {
    setTimeout(() => item.remove(), timeout);
  }
  // 最多留 3 条，多了把最旧的挤掉
  while (box.children.length > 3) box.firstElementChild.remove();
}

function renderStats(user) {
  const cards = [
    ['当前 rating', user.rating ?? '未定级', user.rank ?? '—'],
    ['历史最高', user.maxRating ?? '—', user.maxRank ?? '—'],
    ['通过题目', user.solvedCount, `共提交 ${user.submissionCount} 次`],
    ['做了没过的题', user.attemptedCount, '值得回头重做'],
  ];
  $('stats').innerHTML = cards
    .map(
      ([label, value, note]) => `
        <div class="stat">
          <div class="stat-label">${label}</div>
          <div class="stat-value" style="color:${typeof value === 'number' && label.includes('rating') ? ratingColor(value) : 'inherit'}">${value}</div>
          <div class="stat-note">${note ?? ''}</div>
        </div>`,
    )
    .join('');
}

function renderRatingChart(history) {
  const container = $('rating-chart');
  if (!history || history.length < 2) {
    container.innerHTML = '<p class="subtle">还没有 rated 比赛记录，先打几场再来。</p>';
    return;
  }

  const width = 1000;
  const height = 140;
  const pad = 8;
  const ratings = history.map((entry) => entry.rating);
  const min = Math.min(...ratings) - 50;
  const max = Math.max(...ratings) + 50;
  const span = Math.max(1, max - min);

  const points = history.map((entry, index) => {
    const x = pad + (index / (history.length - 1)) * (width - pad * 2);
    const y = height - pad - ((entry.rating - min) / span) * (height - pad * 2);
    return [x, y];
  });

  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${pad},${height - pad} ${line} ${width - pad},${height - pad}`;
  const last = points[points.length - 1];
  const color = ratingColor(history[history.length - 1].rating);

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.35" />
          <stop offset="100%" stop-color="${color}" stop-opacity="0" />
        </linearGradient>
      </defs>
      <polygon points="${area}" fill="url(#fill)" />
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" />
      <circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${color}" />
    </svg>
    <p class="subtle">共 ${history.length} 场 rated 比赛，最近一次 ${history[history.length - 1].rating} 分（${history[history.length - 1].name}）</p>
  `;
}

async function loadUser(force = false) {
  const handle = $('handle-input').value.trim();
  if (!handle) {
    showHint('先填一个 Codeforces 用户名吧。', true);
    return;
  }

  state.handle = handle;
  saveSettings({ handle });
  // 比赛清单和备赛方案是按账号存的，换号之后下次进备赛页要重新拉
  state.prep.loaded = false;
  state.prep.contests = [];
  state.prep.plan = null;
  // 已经生成过的题解一次性拉回来（题号 → 题解），题单里直接显示「看题解」。
  // ⚠️ 必须挂在 state.handle 赋值之后：loadSolutions() 拿不到 handle 就直接 return 了，
  // 早于这里调用等于白跑一遍，界面会永远以为「没生成过」，点一次就重复生成一次。
  loadSolutions();

  const button = $('load-btn');
  button.disabled = true;
  button.textContent = '加载中…';
  setStatus('正在从 Codeforces 抓取数据', { busy: true });
  showHint('正在抓取，第一次会比较慢（要下载全站题库）。');

  try {
    const { user } = await getJson(
      `/api/user?handle=${encodeURIComponent(handle)}${force ? '&refresh=1' : ''}`,
    );
    // 题库页推荐题目时要知道你现在多少分；顶栏的爬升轨道和平台战绩也要用这份原始数据
    state.rating = user.rating ?? null;
    state.user = user;
    renderStats(user);
    renderRatingChart(user.ratingHistory);
    renderTopbar();
    renderPlatformBand();
    renderOjPie();
    $('overview-handle').textContent = `${user.displayHandle} · 数据更新于 ${new Date(user.updatedAt).toLocaleString(intlLocale)}`;

    // 目标分数只在用户从没设过的时候才给建议值，
    // 否则每次加载账号都会把用户自己定的目标覆盖掉。
    if (!state.hasSavedTarget) {
      const suggested = Math.min(
        3500,
        Math.max(900, Math.round(((user.rating ?? 800) + 200) / 50) * 50),
      );
      $('target-input').value = suggested;
      $('target-range').value = suggested;
      state.target = suggested;
    }

    markViewReady('panel-overview');
    markViewReady('panel-target');
    setStatus(`已同步 ${user.displayHandle} 的数据`);
    showHint('数据抓好了，接着设定目标 rating 就行。');
    loadCalendar();
    loadActivity();
    loadBlocked();
    loadSolved();
    // 题库页开着的话，换账号后刷新一下「做过没」的标记
    if (bankState.loaded) loadProblems({ keepPage: true });
    return true;
  } catch (error) {
    setStatus('抓取失败');
    showHint(error.message, true);
    return false;
  } finally {
    button.disabled = false;
    button.textContent = '重新加载';
  }
}

// ---------- 每日补一次提交 ----------
// 打开应用时问一次「要不要补提交」，服务端按 24 小时节流，一天最多真去拉一次。
// 补它只为了两件事：让「没做过的题」这份排除名单是新的、统计数字对得上。
// 勾选一律不动——题单里的勾只由你自己点。
// 失败一律静默：这是个锦上添花的动作，不能因为它弹错误、也不能拖慢首屏。

async function syncRecentSubmissions(handle) {
  const target = handle ?? state.handle;
  if (!target) return 0;
  try {
    const result = await postJson('/api/sync-submissions', { handle: target });
    if (result?.skipped) return 0;
    // 有新增就不在这里重算了：启动流程紧接着就会自己拉一份计划，重算两次没意义
    return Number(result?.added ?? 0);
  } catch {
    return 0;
  }
}

async function generatePlan(force = false, { scroll = true, quiet = false } = {}) {
  if (!state.handle) return;

  const target = Number($('target-input').value);
  const weekly = Number($('weekly-input').value);
  if (!Number.isFinite(target) || target < 800 || target > 4000) {
    showHint('目标 rating 请填 800 到 4000 之间的数字。', true);
    return;
  }

  state.target = Math.round(target);
  state.weekly = Math.max(1, Math.round(weekly) || 10);
  state.hasSavedTarget = true;
  $('weekly-input-2').value = state.weekly;
  saveSettings({ handle: state.handle, target: state.target, weekly: state.weekly });

  const button = $('plan-btn');
  button.disabled = true;
  button.textContent = '生成中…';
  if (!quiet) setStatus('正在生成训练计划', { busy: true });

  try {
    const data = await getJson(
      `/api/plan?handle=${encodeURIComponent(state.handle)}&target=${state.target}&weekly=${state.weekly}${force ? '&refresh=1' : ''}`,
    );
    state.planData = data.plan;
    state.done = new Set(data.done ?? []);
    // 手感反馈、热身包、复盘卡、临时加题：都跟着计划一起回来
    state.feedback = new Map((data.feedback ?? []).map((row) => [`${row.contestId}-${row.index}`, row.feel]));
    state.warmup = data.warmup ?? null;
    state.retro = data.retro ?? null;
    state.extraTasks = data.extraTasks ?? {};
    state.feedbackShiftValue = data.feedbackShift ?? 0;
    renderWarmup();
    // 计划是钉住的，服务端会告诉我们它是哪天定下来的；日程从这里开始排
    state.planStart = new Date(data.plan.generatedAt ?? Date.now());
    // 手动排进某天的补题（补题队列 → 排进今天）
    state.extras = data.extras ?? {};
    // 把各阶段的题目拍平成一条有序列表，按天排布要用
    state.planProblems = data.plan.stageList.flatMap((stage) =>
      stage.problems.map((problem) => ({ ...problem, stage: stage.index })),
    );
    // 已经钉死的日子（过去那几天做的是哪几题）。要在 planProblems 之后解析：
    // 计划里还翻得到的题用计划那份，翻不到的用服务端从题库补的题面。
    // 「重新生成计划」时服务端会把今天以后的钉子拔掉，所以这里拿到的就是最新一份。
    state.pinnedDays = resolvePinnedDays(data.schedule);
    state.pinSignature = '';
    renderPlan(data.plan);
    renderAxes(data.plan.axes ?? []);
    renderTags(data.plan.weakTags);
    markViewReady('panel-plan');
    markViewReady('panel-tags');
    if (!quiet) setStatus('计划已生成');
    if (scroll) $('panel-plan').scrollIntoView({ behavior: 'smooth', block: 'start' });
    rebuildSchedule();
    loadVirtual();
    // 计划生成完顺带把补题队列刷新一下（提交记录可能刚同步过）
    loadReview();
    loadGrowth();
  } catch (error) {
    if (quiet) return;
    setStatus(`生成失败：${error.message}`);
    // 失败给一个「重试」按钮，网络抖一下不用自己再找按钮
    showHint(`生成训练计划失败：${error.message}`, true, {
      label: '重试',
      run: () => generatePlan(force, { scroll }),
    });
  } finally {
    button.disabled = false;
    button.textContent = '重新生成计划';
  }
}

function renderPlan(plan) {
  syncPlanFilterOptions(plan);
  const direction = plan.gap > 0 ? `目标 +${plan.gap}` : '巩固当前水平';
  // 完成情况：分成「自己勾的」和「提交记录里已经通过的」，后者是这版新加的自动打勾
  const totalPlanned = plan.stageList.reduce((sum, stage) => sum + stage.problems.length, 0);
  const doneCount = plan.stageList.reduce(
    (sum, stage) =>
      sum + stage.problems.filter((problem) => state.done.has(`${problem.contestId}-${problem.index}`)).length,
    0,
  );
  const progressLine = doneCount
    ? `已完成 ${doneCount}/${totalPlanned} 题。`
    : '';
  // 计划是按「生成那天的分数」钉住题量的：上分/掉分不会自动重排（否则日程会整体往前挤）。
  // 所以这里的分数有两套：plan.current 是计划自己的基准，plan.userCurrent 是你此刻的真实分。
  // 两者不一样时，句式换成「计划定下时 X 分 → Y 分」，免得写成「当前 X 分」而实际上不是。
  const liveRating = Number.isFinite(plan.userCurrent) ? Math.round(plan.userCurrent) : null;
  const drift = liveRating != null && liveRating !== plan.current ? liveRating - plan.current : 0;
  const planBasis = drift
    ? `计划定下时 ${plan.current} 分 → ${plan.target} 分（${direction}）。`
    : `当前 ${plan.current} 分 → 目标 ${plan.target} 分（${direction}）。`;
  const driftLine = drift
    ? `你现在的分数是 ${liveRating} 分（${drift > 0 ? '+' : ''}${drift}）。计划不会自己变——想按现在的分数重挑一批，点右上角「重新生成计划」。`
    : '';
  $('plan-summary').textContent =
    planBasis +
    `按每周 ${plan.weekly} 题估算，全程约 ${plan.totalNeeded} 题、${plan.weeks} 周，分 ${plan.stages} 个阶段推进。` +
    driftLine +
    progressLine;

  // 「按天看」时整块换成按天分组的折叠列表，其它（摘要、说明）不变
  $('plan-stages').innerHTML = planByDay
    ? planByDayHtml()
    : plan.stageList
    .map((stage) => {
      const visible = stage.problems.filter(matchesPlanFilter);
      const rows = visible
        .map((problem) => problemRow(problem, stage.targetRating))
        .join('');

      const review = stage.review.length
        ? `<p class="subtle">做过但没通过的题（建议优先补齐）：</p>
           <table class="problem-table">${stage.review.map((problem) => problemRow(problem, stage.targetRating, `失败 ${problem.attempts} 次`)).join('')}</table>`
        : '';

      // 隐藏标签模式下，连「重点补强」那行一起换掉——它就是方向信息，
      // 留着等于把标签泄了。改成只说覆盖了几个方向、几个是盲区。
      const blindCount = stage.focusTags.filter((item) => item.kind === 'untouched').length;
      const focusLine = state.hideTags
        ? `<div class="focus-tags">
             <span class="stage-meta">${ui(
               `这份计划覆盖 ${stage.axisPlan?.length ?? 0} 个算法方向${
                 blindCount ? `，其中 ${blindCount} 个你还没碰过` : ''
               }。标签已隐藏，自己判断怎么做。`,
               `This plan covers ${stage.axisPlan?.length ?? 0} algorithm topics${
                 blindCount ? `, ${blindCount} of which are new to you` : ''
               }. Tags are hidden, so use your own judgment.`,
             )}</span>
           </div>`
        : `<div class="focus-tags">
             <span class="stage-meta">重点补强：</span>
             ${stage.focusTags
               .map(
                 (item) =>
                   `<span class="tag-pill" title="${escapeHtml(item.tag)}">${escapeHtml(
                     tagZh(item.tag),
                   )}<span class="pill-note">${KIND_LABEL[item.kind] ?? ''}</span></span>`,
               )
               .join('')}
           </div>`;

      const axisLine =
        !state.hideTags && stage.axisPlan?.length
          ? `<div class="axis-plan">${stage.axisPlan
              .map((row) => `${escapeHtml(row.axis)} ${row.count}`)
              .join(' · ')}</div>`
          : '';

      return `
        <div class="stage">
          <div class="stage-head">
            <div>
              <div class="stage-title">${ui(
                `${stage.label} · 练 ${stage.band[0]} ~ ${stage.band[1]} 分`,
                `${translate(stage.label)} · Practice ${stage.band[0]}–${stage.band[1]} pts`,
              )}</div>
              <div class="stage-meta">${ui(
                `约 ${stage.count} 题 / ${stage.weeks} 周 · 该区间还有 ${stage.unsolvedSupply} 道你没做过的题${
                  visible.length !== stage.problems.length ? ` · 筛选后显示 ${visible.length} 题` : ''
                }`,
                `About ${stage.count} problems over ${stage.weeks} weeks · ${stage.unsolvedSupply} unsolved problems remain in this range${
                  visible.length !== stage.problems.length
                    ? ` · Showing ${visible.length} of ${stage.problems.length} after filtering`
                    : ''
                }`,
              )}</div>
              ${axisLine}
            </div>
            <div class="stage-meta">${ui(`目标水平 ${stage.targetRating}`, `Target rating ${stage.targetRating}`)}</div>
          </div>
          <div class="stage-body">
            ${focusLine}
            <table class="problem-table">${rows}</table>
            ${review}
          </div>
        </div>`;
    })
    .join('');

  $('plan-notes').innerHTML = plan.notes.map((note) => `<li>${note}</li>`).join('');
  updatePlanFilterCount();
}

function problemRow(problem, target, extraNote = '') {
  const key = `${problem.contestId}-${problem.index}`;
  const isDone = state.done.has(key);
  // 隐藏标签模式：题单里不显示这道题属于哪些方向，自己判断怎么做
  const tags = state.hideTags ? '' : tagSpans(problem.tags, 3);
  const elsewhere = state.luoguKeys.has(key)
    ? '<span class="solved-elsewhere">洛谷做过</span>'
    : '';
  const source = platformBadge(problem);
  const swapButton = problem.swappedFrom
    ? `<button type="button" class="swap-btn" data-swap-undo="${problem.swappedFrom}" title="换回系统推荐的那道题">还原</button>`
    : `<button type="button" class="swap-btn" data-swap-key="${key}" title="换一道同方向、难度差不多的题">换一道</button>`;
  // 「放到最后」会真的改顺序（日程也跟着变），不是只改显示
  const deferButton = problem.deferred
    ? `<button type="button" class="swap-btn" data-defer-undo="${key}" title="取消「放到最后」">取消</button>`
    : `<button type="button" class="swap-btn" data-defer-key="${key}" title="挪到本阶段最后再做">放最后</button>`;
  const deferredTag = problem.deferred ? '<span class="deferred-tag">已放最后</span>' : '';
  return `
    <tr class="${isDone ? 'done' : ''}" data-key="${key}"${problem.swappedFrom ? ` data-swapped-from="${problem.swappedFrom}"` : ''}>
      <td style="width:28px">
        <input type="checkbox" ${isDone ? 'checked' : ''}
               data-contest="${problem.contestId}" data-index="${problem.index}" />
      </td>
      <td class="problem-code">${problemCodeText(problem)}</td>
      <td>
        <a class="problem-name" href="${problemHref(problem)}" target="_blank" rel="noreferrer">${problem.name}</a>${source}${elsewhere}${deferredTag}
        ${
          tags || extraNote
            ? `<div class="problem-tags">${tags}${tags && extraNote ? ' · ' : ''}${extraNote}</div>`
            : ''
        }
      </td>
      <td style="width:70px">${ratingBadge(problem.rating)}</td>
      <td style="width:90px" class="problem-tags">${solvedCountText(problem)}</td>
      <td style="width:44px">
        <button type="button" class="block-btn" data-block-key="${key}"
                data-block-contest="${problem.contestId}" data-block-index="${problem.index}"
                data-block-name="${escapeHtml(problem.name)}" data-block-rating="${problem.rating ?? ''}"
                title="永久屏蔽这道题，以后不再推荐">✕</button>
      </td>
      <td style="width:150px"><div class="row-actions">${swapButton}${deferButton}</div></td>
    </tr>`;
}

const KIND_LABEL = {
  untouched: '未接触',
  weak: '偏弱',
  slight: '略有欠缺',
  strong: '已达标',
};

/** 8 个知识方向的能力画像。柱长用固定刻度，方便跨时间对比。 */
function renderAxes(axes) {
  if (!axes.length) {
    $('axis-list').innerHTML = '<p class="subtle">还没有可用的过题数据。</p>';
    return;
  }
  const AXIS_MIN = 800;
  const AXIS_MAX = 3000;

  $('axis-list').innerHTML = axes
    .map((entry) => {
      const has = entry.representative != null;
      const percent = has
        ? Math.max(3, Math.min(100, ((entry.representative - AXIS_MIN) / (AXIS_MAX - AXIS_MIN)) * 100))
        : 0;
      const gap = entry.gapVsSelf;
      const note = has
        ? `${entry.representative} · ${gap >= 0 ? '+' : ''}${gap} · ${entry.count} 题`
        : '还没接触过';
      const noteClass = has ? (gap >= 0 ? 'above' : 'below') : '';
      return `
        <div class="axis-row">
          <span>${entry.axis}</span>
          <div class="axis-track ${has ? '' : 'empty'}">${has ? `<span style="width:${percent}%"></span>` : ''}</div>
          <span class="axis-note ${noteClass}">${note}</span>
        </div>`;
    })
    .join('');
}

function renderTags(weakTags) {
  if (!weakTags?.length) {
    $('tag-list').innerHTML = '<p class="subtle">没有可分析的数据。</p>';
    return;
  }
  $('tag-list').innerHTML = weakTags
    .map((entry) => {
      const detail =
        entry.kind === 'untouched'
          ? '一道都没做过'
          : `做过 ${entry.solvedCount} 题 · 75 分位 ${entry.representative} · 最高 ${entry.maxRating}`;
      return `
        <div class="tag-row">
          <span title="${escapeHtml(entry.tag)}">${escapeHtml(tagZh(entry.tag))}<span class="pill-note">${KIND_LABEL[entry.kind] ?? ''}</span></span>
          <div class="tag-bar"><span style="width:${Math.max(3, entry.weakness)}%"></span></div>
          <span class="problem-tags">${detail}</span>
        </div>`;
    })
    .join('');
}

/**
 * 勾选 / 取消一道题。训练计划里的勾和「今天」卡片里的勾走同一条路。
 *
 * 勾完立刻重画计划摘要和今天卡片（进度条马上跟着变），但**不重排日程**：
 * 日程是按计划定下来的那天排的，勾掉一题不该让别的题往前挪位置。
 */
async function markProblemDone(contestId, index, done) {
  const key = `${contestId}-${index}`;
  if (done) state.done.add(key);
  else state.done.delete(key);
  if (state.planData) renderPlan(state.planData);
  renderTodayCard();

  try {
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: state.handle, target: state.target, contestId, index, done }),
    });
  } catch {
    setStatus('进度保存失败，本地勾选仍在');
  }
}

$('plan-stages').addEventListener('change', (event) => {
  const checkbox = event.target.closest('input[type="checkbox"]');
  if (!checkbox) return;
  markProblemDone(Number(checkbox.dataset.contest), checkbox.dataset.index, checkbox.checked);
});

$('today-card').addEventListener('change', (event) => {
  const checkbox = event.target.closest('input[type="checkbox"]');
  if (!checkbox) return;
  markProblemDone(Number(checkbox.dataset.contest), checkbox.dataset.index, checkbox.checked);
});

// 今日卡片里除了打勾，还有三个动作：标手感、复制题单、补一个方向
$('today-card').addEventListener('click', async (event) => {
  const feel = event.target.closest('[data-feel]');
  if (feel) {
    const key = feel.dataset.feelKey;
    const dash = key.indexOf('-');
    sendFeedback(Number(key.slice(0, dash)), key.slice(dash + 1), feel.dataset.feel);
    return;
  }
  if (event.target.closest('#copy-today')) {
    copyTodayList();
    return;
  }
  if (event.target.closest('#gen-solutions')) {
    generateTodaySolutions();
    return;
  }
  const solutionBtn = event.target.closest('[data-solution-key]');
  if (solutionBtn) {
    const target = findProblemByKey(solutionBtn.dataset.solutionKey);
    if (target) openSolutionDialog(target);
    return;
  }
  // 今日卡片上的「换一道 / 放最后」：和训练计划里走同一套函数
  const swapOnCard = event.target.closest('[data-swap-key]');
  if (swapOnCard) {
    swapProblem(swapOnCard.dataset.swapKey);
    return;
  }
  const undoOnCard = event.target.closest('[data-swap-undo]');
  if (undoOnCard) {
    undoSwap(undoOnCard.dataset.swapUndo);
    return;
  }
  const deferOnCard = event.target.closest('[data-defer-key]');
  if (deferOnCard) {
    setDeferred(deferOnCard.dataset.deferKey, true);
    return;
  }
  const undeferOnCard = event.target.closest('[data-defer-undo]');
  if (undeferOnCard) {
    setDeferred(undeferOnCard.dataset.deferUndo, false);
    return;
  }
  const add = event.target.closest('#extra-add');
  if (add) {
    const axis = $('extra-axis')?.value;
    if (!axis || !state.handle) return;
    add.disabled = true;
    add.textContent = '正在挑题…';
    try {
      const result = await postJson('/api/plan/extra', {
        handle: state.handle,
        axis,
        date: dateKey(new Date()),
        exclude: state.planProblems.map((problem) => `${problem.contestId}-${problem.index}`),
      });
      toast(`已给今天加了 ${result.problems.length} 道「${axis}」的题。`);
      await generatePlan(false, { scroll: false });
    } catch (error) {
      toast(`加题失败：${error.message}`, { error: true });
    } finally {
      add.disabled = false;
      add.textContent = '今天补一个方向';
    }
  }
});

$('handle-input').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') loadUser();
});
// ---------- 永久屏蔽题目 ----------
// 有些题就是不想再做（题目本身有问题、或者不符合你的训练方向）。
// 屏蔽后不会再出现在任何推荐里，但随时可以在设置里恢复。

/**
 * 题号显示：Codeforces 是 1234A，AtCoder 是 ABC300E。
 * 服务端会给好 code，老数据没有这个字段就退回「比赛号 + 题号」。
 */
function problemCodeText(problem) {
  return problem.code ?? `${problem.contestId}${problem.index}`;
}

/** 题目链接：服务端按平台给好了 url，没有就退回 Codeforces 的地址。 */
function problemHref(problem) {
  return (
    problem.url ?? `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}`
  );
}

/**
 * 来源角标。CF 的题不标（那是主场，标了反而吵），只标 AtCoder。
 * 鼠标悬停能看到 AtCoder 自己的难度值，方便核对折算对不对。
 */
function platformBadge(problem) {
  if (problem.platform === 'atcoder') {
    const raw = problem.nativeRating != null ? `（AtCoder 难度 ${problem.nativeRating}）` : '';
    return `<span class="platform-tag" title="AtCoder 题${raw}，已折算成练习区间里的分值">AtCoder</span>`;
  }
  if (problem.platform === 'luogu') {
    // LUOGU_SHORT 就是平台数据那儿用的那套难度名，这里复用它，两处别写两套
    const level = LUOGU_SHORT[problem.nativeRating];
    const raw = level ? `（洛谷难度：${level}）` : '';
    return `<span class="platform-tag" title="洛谷题${raw}，已折算成练习区间里的分值">洛谷</span>`;
  }
  return '';
}

/**
 * 题单里那一列「多少人过」。
 * AtCoder 那边我们只抓了难度、没抓过题人数，就显示它自己的难度值——
 * 空着或者写「0 人过」都不对。
 */
function solvedCountText(problem) {
  if (problem.platform === 'atcoder') {
    return problem.nativeRating != null
      ? `<span title="AtCoder 自己的难度估计（Kenkoooo），折算成练习分值是 ${problem.rating}">ATC ${problem.nativeRating}</span>`
      : '—';
  }
  if (problem.platform === 'luogu') {
    const level = LUOGU_SHORT[problem.nativeRating] ?? '';
    return problem.solvedCount
      ? `<span title="洛谷上的通过提交数，难度档：${level}">${problem.solvedCount} 次通过</span>`
      : `<span title="洛谷难度档：${level}">${level}</span>`;
  }
  return `${problem.solvedCount} 人过`;
}

async function loadBlocked() {
  if (!state.handle) return;
  try {
    const { blocked } = await getJson(`/api/blocked?handle=${encodeURIComponent(state.handle)}`);
    state.blocked = blocked;
    renderBlockedList();
  } catch {
    /* 读不到就先不显示 */
  }
}

function renderBlockedList() {
  const box = $('blocked-list');
  if (!state.blocked?.length) {
    box.innerHTML =
      '<p class="subtle">还没有屏蔽任何题目。在训练计划里点题目右侧的 ✕ 就能永久屏蔽。</p>';
    return;
  }
  box.innerHTML = state.blocked
    .map(
      (item) => `<div class="record-row">
        <span class="record-time">${new Date(item.createdAt).toLocaleDateString(intlLocale)}</span>
        <span class="record-name">
          <span class="record-code">${problemCodeText(item)}</span>
          <a href="${problemHref(item)}"
             target="_blank" rel="noreferrer">${escapeHtml(item.name ?? '（记录时没存下题目名）')}</a>${platformBadge(item)}
        </span>
        <span>${ratingBadge(item.rating)}</span>
        <button type="button" class="btn" data-unblock-contest="${item.contestId}"
                data-unblock-index="${item.index}" style="padding:4px 10px;font-size:12px">恢复</button>
      </div>`,
    )
    .join('');
}

// ---------- 成长报告 ----------
// 按周看做题量和平均难度，并把每场 rated 比赛标出来，附上赛前两周的训练量。
// 目的就一个：让你自己看出「练得多 → 涨分」还是「停一阵 → 掉分」。

async function loadGrowth() {
  if (!state.handle) return;
  try {
    state.growth = await getJson(`/api/growth?handle=${encodeURIComponent(state.handle)}&weeks=26`);
    renderGrowth();
    markViewReady('panel-growth');
    loadHandles();
  } catch {
    /* 读不到就先不显示 */
  }
}

// ---------- 多账号 ----------
// 数据本来就是按账号分开存在库里的，这里只是「记住用过谁」+ 提供切换和对比入口。

async function loadHandles() {
  try {
    const { handles } = await getJson('/api/handles');
    state.handles = handles ?? [];
  } catch {
    state.handles = [];
  }
  const switcher = $('handle-switch');
  const known = $('compare-known');
  if (!switcher || !known) return;

  const current = (state.handle ?? '').toLowerCase();
  switcher.innerHTML = state.handles
    .map(
      (item) =>
        `<option value="${escapeHtml(item.handleKey)}" ${item.handleKey === current ? 'selected' : ''}>${escapeHtml(
          item.display,
        )}</option>`,
    )
    .join('');
  if (!state.handles.length) switcher.innerHTML = '<option value="">还没有账号</option>';

  // 对比那一栏是手打 ID 的输入框，这里只是把「本机加载过的其他账号」做成候选，
  // 点一下就能填进去。没加载过的账号照样能直接打名字。
  known.innerHTML =
    state.handles
      .filter((item) => item.handleKey !== current)
      .map(
        (item) =>
          `<option value="${escapeHtml(item.handleKey)}">${escapeHtml(item.display)}</option>`,
      )
      .join('');
}

$('handle-switch').addEventListener('change', async (event) => {
  const handle = event.target.value;
  if (!handle || handle === (state.handle ?? '').toLowerCase()) return;
  $('handle-input').value = handle;
  // 切换账号只是换当前用哪个：设置、计划、进度都是按账号存的，互不影响
  saveSettings({ handle });
  // 上一个人的对比结果要先清掉，否则看着像是新账号比出来的
  state.compare = null;
  state.compareOther = null;
  $('compare-input').value = '';
  renderCompare();
  await loadUser(true);
  // 计划、日程、成长都是按账号算出来的，切完必须重来一遍，
  // 不然这几块还显示着上一个人的数据，得等手动点「重新生成计划」才对。
  if (state.hasSavedTarget) await generatePlan(false, { scroll: false });
  setStatus(`已切换到 ${handle}`);
});

// 「清除对比」之后要把这句提示恢复成默认的，否则界面上还留着上一对账号的名字
const COMPARE_HINT_DEFAULT = $('compare-hint').textContent.replace(/\s+/g, ' ').trim();

async function loadCompare(rawOther) {
  const other = String(rawOther ?? '').trim();
  const current = (state.handle ?? '').toLowerCase();

  if (!other || !state.handle) {
    state.compare = null;
    state.compareOther = null;
    $('compare-result').innerHTML = '';
    $('compare-hint').textContent = COMPARE_HINT_DEFAULT;
    renderGrowth();
    return;
  }
  if (other.toLowerCase() === current) {
    showHint('这是当前账号自己，换成别人的 ID 吧。', true);
    return;
  }

  // 第一次比某个人的时候要现抓他的数据，会等几秒
  setStatus(`正在读 ${other} 的数据`, { busy: true });
  try {
    state.compare = await getJson(
      `/api/compare?handle=${encodeURIComponent(state.handle)}&other=${encodeURIComponent(other)}`,
    );
    state.compareOther = state.compare.other.handle;
    $('compare-input').value = state.compare.other.display;
    renderCompare();
    renderGrowth();
    setStatus(`已对比 ${state.compare.other.display}`);
    // 刚比过的人现在也算「用过的账号」，候选列表顺手补上
    loadHandles();
  } catch (error) {
    setStatus('对比失败');
    showHint(error.message, true);
  }
}

/** 涨分涂绿、掉分涂红；0 和没数据保持原色，涂绿会让人以为涨了。 */
function signedClass(value) {
  if (value == null || value === 0) return '';
  return value > 0 ? 'growth-up' : 'growth-down';
}

function renderCompare() {
  const data = state.compare;
  const box = $('compare-result');
  if (!data) {
    box.innerHTML = '';
    $('compare-hint').textContent = COMPARE_HINT_DEFAULT;
    return;
  }
  const axisRows = data.axes
    .map((row) => {
      const diff = row.diff;
      const diffText =
        diff == null
          ? '—'
          : `<span class="${signedClass(diff)}">${diff > 0 ? '+' : ''}${diff}</span>`;
      return `<tr>
        <td style="width:180px">${escapeHtml(row.axis)}</td>
        <td style="width:90px" class="problem-tags">${row.base ?? '—'}</td>
        <td style="width:90px" class="problem-tags">${row.other ?? '—'}</td>
        <td>${diffText}</td>
      </tr>`;
    })
    .join('');

  const sharedRows = data.shared
    // 题库里查不到的题（没难度没标签）不显示，只在下面那行提示里报个数
    .filter((row) => row.rating != null)
    .slice(0, 20)
    .map(
      (row) => `<tr>
        <td class="problem-code">${row.contestId}${row.index}</td>
        <td><a class="problem-name" href="https://codeforces.com/problemset/problem/${row.contestId}/${
          row.index
        }" target="_blank" rel="noreferrer">${escapeHtml(row.name)}</a></td>
        <td style="width:70px">${ratingBadge(row.rating)}</td>
        <td style="width:110px" class="problem-tags">${
          row.baseAt ? new Date(row.baseAt * 1000).toLocaleDateString(intlLocale) : '—'
        }</td>
        <td style="width:110px" class="problem-tags">${
          row.otherAt ? new Date(row.otherAt * 1000).toLocaleDateString(intlLocale) : '—'
        }</td>
        <td style="width:110px" class="problem-tags">${row.first === 'base' ? '我先' : '对方先'}</td>
      </tr>`,
    )
    .join('');

  $('compare-hint').textContent =
    `${data.base.display}（${data.base.rating ?? '—'} 分，通过 ${data.base.solvedCount} 题） 对比 ` +
    `${data.other.display}（${data.other.rating ?? '—'} 分，通过 ${data.other.solvedCount} 题）。` +
    `两人都做过的题 ${data.sharedCount} 道，下面列最近 20 道。`;

  box.innerHTML = `
    <table class="problem-table">
      <tr class="growth-head"><td>方向</td><td>${escapeHtml(data.base.display)}</td><td>${escapeHtml(
        data.other.display,
      )}</td><td>差</td></tr>
      ${axisRows}
    </table>
    ${
      data.shared.length
        ? `<h4 class="settings-sub">同一道题谁先做出来</h4>
           <table class="problem-table">
             <tr class="growth-head"><td>题号</td><td>题名</td><td>难度</td><td>${
               escapeHtml(data.base.display)
             }</td><td>${escapeHtml(data.other.display)}</td><td>谁先</td></tr>
             ${sharedRows}
           </table>`
        : '<p class="subtle">两个人还没有共同做过的题。</p>'
    }`;
}

$('compare-go').addEventListener('click', () => loadCompare($('compare-input').value));
$('compare-input').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  loadCompare($('compare-input').value);
});
$('compare-clear').addEventListener('click', () => {
  $('compare-input').value = '';
  loadCompare('');
});

function renderGrowth() {
  const data = state.growth;
  if (!data) return;
  const { weeks, contests, summary } = data;

  $('growth-summary').textContent =
    `最近 ${summary.weeks} 周共做 ${summary.solved} 题${
      summary.avgRating ? `，平均难度 ${summary.avgRating} 分` : ''
    }；同期打了 ${summary.contests} 场 rated，合计${
      summary.delta >= 0 ? `涨 ${summary.delta}` : `掉 ${Math.abs(summary.delta)}`
    } 分。`;

  // 柱状图：一根柱子一周，比赛用小圆点标在对应周上
  const width = 1000;
  const height = 190;
  const pad = 10;
  // 有对比账号时，两个账号共用同一个刻度，柱子才可比
  const otherWeeks = state.compare?.other?.weekly ?? null;
  const maxSolved = Math.max(
    1,
    ...weeks.map((row) => row.solved),
    ...(otherWeeks?.map((row) => row.solved) ?? []),
  );
  const slot = (width - pad * 2) / weeks.length;
  const barWidth = Math.max(4, slot * 0.62);
  const bars = weeks
    .map((row, index) => {
      const barHeight = (row.solved / maxSolved) * (height - pad * 3);
      const x = pad + index * slot + (slot - barWidth) / 2;
      const y = height - pad - barHeight;
      const color = row.avgRating ? ratingColor(row.avgRating) : 'var(--border)';
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(
        1,
        barHeight,
      ).toFixed(1)}" rx="2" fill="${color}" opacity="0.75"><title>${row.week} 起这一周：${row.solved} 题${
        row.avgRating ? `，平均 ${row.avgRating} 分` : ''
      }</title></rect>`;
    })
    .join('');

  const markers = contests
    .map((contest) => {
      const index = weeks.findIndex((row) => row.week === contest.week);
      if (index < 0) return '';
      const x = pad + index * slot + slot / 2;
      const up = (contest.delta ?? 0) >= 0;
      const color = contest.delta == null ? 'var(--text-dim)' : up ? 'var(--ok-text, #4ade80)' : 'var(--danger)';
      const label = contest.delta == null ? '?' : `${up ? '+' : ''}${contest.delta}`;
      return `<g><circle cx="${x.toFixed(1)}" cy="${pad + 4}" r="3.5" fill="${color}" /><text x="${x.toFixed(
        1,
      )}" y="${pad - 2}" font-size="9" text-anchor="middle" fill="${color}">${label}</text><title>${
        contest.name
      }：${label} 分</title></g>`;
    })
    .join('');

  // 对比账号的每周题量画成一条细线，叠在同一张图上
  let compareLine = '';
  let compareNote = '';
  let compareNoteEn = '';
  if (otherWeeks?.length) {
    const points = otherWeeks
      .map((row, index) => {
        const x = pad + index * slot + slot / 2;
        const y = height - pad - (row.solved / maxSolved) * (height - pad * 3);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    compareLine = `<polyline points="${points}" fill="none" stroke="var(--warn, #d9a441)" stroke-width="2" stroke-dasharray="5 3" />`;
    compareNote = `，虚线是 ${escapeHtml(state.compare.other.display)} 的每周题量`;
    compareNoteEn = `; the dashed line shows ${escapeHtml(state.compare.other.display)}'s weekly volume`;
  }

  $('growth-chart').innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${bars}${compareLine}${markers}</svg>
    <p class="subtle">${ui(
      `柱子是一周做通过的题数（颜色按当周平均难度），上面的小圆点是比赛，写着这场涨跌多少分${compareNote}。`,
      `Bars show the number of problems solved in a week, colored by that week's average difficulty. Dots above mark rated contests and show the rating change${compareNoteEn}.`,
    )}</p>
    <div class="reco-actions"><button type="button" class="btn small" id="export-growth">导出图片（SVG）</button></div>`;
  $('export-growth')?.addEventListener('click', exportChartSvg);
  if (data.conclusion) {
    $('growth-summary').textContent += ` ${data.conclusion}`;
  }

  if (!contests.length) {
    $('growth-contests').innerHTML = '<p class="subtle">最近这段时间没有 rated 比赛记录。</p>';
  } else {
    const rows = [...contests]
      .reverse()
      .map(
        (contest) => `<tr>
          <td class="gc-name"><a class="problem-name" href="https://codeforces.com/contest/${contest.contestId}"
                 target="_blank" rel="noreferrer">${escapeHtml(contest.name || String(contest.contestId))}</a></td>
          <td class="problem-tags gc-date">${new Date(contest.at * 1000).toLocaleDateString(intlLocale)}</td>
          <td class="${signedClass(contest.delta)}">${
            contest.delta == null ? '—' : `${contest.delta > 0 ? '+' : ''}${contest.delta}`
          }</td>
          <td class="problem-tags">${contest.solvedBefore ? `${contest.solvedBefore} 题` : '没有记录'}</td>
          <td class="problem-tags">${contest.avgRatingBefore ? `${contest.avgRatingBefore} 分` : '—'}</td>
          <td class="problem-tags gc-tag">${contest.tag}</td>
        </tr>`,
      )
      .join('');
    // 这张表在半宽卡片里只有四百多像素，六列中文表头铺不下。
    // 用 table-layout:fixed + colgroup 定死比例，表头缩成两字词，
    // 不然浏览器会按内容抢宽度，把短列压成一字一行的竖排。
    $('growth-contests').innerHTML = `<table class="problem-table growth-contest-table">
      <colgroup>
        <col style="width:31%" /><col style="width:16%" /><col style="width:9%" />
        <col style="width:11%" /><col style="width:11%" /><col style="width:22%" />
      </colgroup>
      <tr class="growth-head">
        <td>比赛</td><td>时间</td><td>涨跌</td><td>题量</td><td>难度</td><td>赛前两周手感</td>
      </tr>${rows}</table>`;
  }

  if (data.axisTrend?.length) {
    $('growth-axes-hint').textContent = `对比 ${data.axisSnapshots} 周前和这一周的各方向 75 分位。`;
    $('growth-axes').innerHTML = `<table class="problem-table">${data.axisTrend
      .map(
        (row) => `<tr>
          <td style="width:160px">${escapeHtml(row.axis)}</td>
          <td style="width:90px" class="problem-tags">${row.before}</td>
          <td style="width:90px" class="problem-tags">${row.now}</td>
          <td class="${signedClass(row.change)}">${row.change > 0 ? '+' : ''}${row.change}</td>
        </tr>`,
      )
      .join('')}</table>`;
  } else {
    $('growth-axes-hint').textContent =
      '各方向 75 分位每周记一次，攒够两周才能看变化（现在是第 ' + (data.axisSnapshots ?? 0) + ' 份）。';
    $('growth-axes').innerHTML = '';
  }
}

// ---------- 补题队列 ----------
// 提交过但没通过的题单独排一队。数据就是 submissions 里没通过的那些，
// 所以「做出来了」会自动出队；这张列表只额外排掉你标过「已补」和被屏蔽的题。

async function loadReview() {
  if (!state.handle) return;
  try {
    const data = await getJson(
      `/api/review-queue?handle=${encodeURIComponent(state.handle)}&sort=${state.reviewSort}`,
    );
    state.review = data.items ?? [];
    // 题库里查不到的题不列出来（没有难度和标签），只在摘要里报个数
    state.reviewMissing = data.missing ?? 0;
    renderReviewQueue();
    renderRailReview();
    // 队列拿到数据以后这块面板才显示出来（和「做题记录」一样的做法）
    markViewReady('panel-review');
  } catch {
    /* 读不到就先不显示 */
  }
}

/** 「补题队列」面板的列表。名字带 Queue，别和虚拟参赛那边的 renderReview 撞了。 */
function renderReviewQueue() {
  const box = $('review-list');
  if (!box) return;
  const items = state.review ?? [];
  // 题库里查不到的题（gym、很早的比赛）没有难度也没有标签，队列里不显示，只报个数
  const hidden = state.reviewMissing
    ? `另有 ${state.reviewMissing} 道题在题库里查不到（没有难度标签），已隐藏。`
    : '';
  $('review-summary').textContent = items.length
    ? `提交过但没通过的题有 ${items.length} 道。补出来的会自动出队；暂时不想看就点「已补」。${hidden}`
    : `这一队是空的：提交过但没通过的题都处理完了。${hidden}`;

  box.innerHTML = items
    .map(
      (item) => `<div class="review-row">
        <span class="record-code">${item.contestId}${item.index}</span>
        <span class="record-name">
          <a href="${item.url}"
             target="_blank" rel="noreferrer">${escapeHtml(item.name)}</a>
        </span>
        <span>${ratingBadge(item.rating)}</span>
        <span class="problem-tags">失败 ${item.attempts} 次${
          item.idleDays != null ? ` · 搁置 ${item.idleDays} 天` : ''
        }</span>
        <button type="button" class="btn" data-review-today="${item.contestId}-${item.index}"
                style="padding:4px 10px;font-size:12px">排进今天</button>
        <button type="button" class="btn" data-review-done="${item.contestId}-${item.index}"
                style="padding:4px 10px;font-size:12px">已补</button>
      </div>`,
    )
    .join('');
}

$('review-toolbar').addEventListener('click', (event) => {
  const button = event.target.closest('[data-review-sort]');
  if (!button) return;
  state.reviewSort = button.dataset.reviewSort;
  document
    .querySelectorAll('#review-toolbar [data-review-sort]')
    .forEach((el) => el.classList.toggle('active', el === button));
  loadReview();
});

$('review-list').addEventListener('click', async (event) => {
  const doneButton = event.target.closest('[data-review-done]');
  const todayButton = event.target.closest('[data-review-today]');
  if (!doneButton && !todayButton) return;
  const key = doneButton ? doneButton.dataset.reviewDone : todayButton.dataset.reviewToday;
  const contestId = Number(key.slice(0, key.indexOf('-')));
  const index = key.slice(key.indexOf('-') + 1);

  try {
    if (doneButton) {
      await postJson('/api/review-queue/done', {
        handle: state.handle,
        contestId,
        index,
        done: true,
      });
      setStatus('已从补题队列移出');
      await loadReview();
      return;
    }

    // 排进今天：写进日程的额外安排，日程和「今天」卡片都会带上它
    const today = dateKey(new Date());
    await postJson('/api/schedule/extra', { handle: state.handle, date: today, contestId, index });
    setStatus('已排进今天');
    await loadReview();
    if (state.planData) {
      // 重新拉一次计划，把 extras 带回来（比在前端拼一份更省心）
      await generatePlan(false, { scroll: false });
    }
  } catch (error) {
    setStatus('操作失败');
    showHint(error.message, true);
  }
});

// ---------- 待补题 ----------
// 一张自己攒的待办清单。和上面那个「补题队列」不是一回事：
//   补题队列 = 从提交记录里自动捞的「提交过但没过」，数据在 submissions 里，做出来自动出队；
//   待补题   = 手加的（题名或链接都行，牛客这种本站没题库的题也能加）+ 自动收进来的
//              「训练日程里过了日子还没打勾」的题，删掉之后不会再被收回来。
// 所以这一页在没有训练计划时也能单独当待办用。

const MAKEUP_PLATFORM_LABELS = {
  codeforces: 'Codeforces',
  atcoder: 'AtCoder',
  luogu: '洛谷',
  nowcoder: '牛客',
  leetcode: '力扣',
  other: '自定义',
};

async function loadMakeup({ keepStatus = true } = {}) {
  if (!keepStatus) state.makeup.status = 'todo';
  // 先把日程里该收的收进来再拉列表，省得「刚打开怎么少了几道」
  await collectMakeupFromSchedule();
  try {
    const query = new URLSearchParams({ status: state.makeup.status });
    if (state.handle) query.set('handle', state.handle);
    const data = await getJson(`/api/makeup?${query}`);
    state.makeup.items = data.items ?? [];
    state.makeup.loaded = true;
    renderMakeup();
    markViewReady('panel-makeup');
  } catch (error) {
    $('makeup-summary').textContent = `待补题读取失败：${error.message}`;
  }
}

function renderMakeup() {
  const box = $('makeup-list');
  if (!box) return;
  const items = state.makeup.items ?? [];
  const todo = items.filter((item) => item.status === 'todo').length;
  const done = items.length - todo;

  const autoCount = items.filter((item) => item.origin === 'auto').length;
  const statusText = { todo: '待补', done: '已补', all: '全部' }[state.makeup.status] ?? '待补';
  $('makeup-summary').textContent = items.length
    ? `当前看的是「${statusText}」，${items.length} 道（待补 ${todo} · 已补 ${done}）${
        autoCount ? `，其中 ${autoCount} 道是从训练日程自动收进来的` : ''
      }。`
    : state.makeup.status === 'todo'
      ? '待补清单是空的。点「添加题目」可以贴链接或写题名；点「收进没做完的」会把训练日程里过期没打勾的题收进来。'
      : '这里还没有内容，切到「待补」看看。';

  document.querySelectorAll('#makeup-tabs [data-makeup-status]').forEach((button) => {
    button.classList.toggle('active', button.dataset.makeupStatus === state.makeup.status);
  });
  $('makeup-clear-done').disabled = done === 0;

  box.innerHTML = items.length
    ? items.map(makeupRow).join('')
    : '<p class="subtle">没有内容。点「添加题目」加一道试试。</p>';
}

function makeupRow(item) {
  // 题号：题库里对得上的存的是 1555-D 这种 key，显示时去掉横线
  const code = item.problemKey ? item.problemKey.replace('-', '') : '';
  const title = item.url
    ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)}</a>`
    : escapeHtml(item.title);
  const meta = [
    item.origin === 'auto' ? ui('日程收进', 'Added from schedule') : null,
    item.planDate ? ui(`原定 ${formatMonthDay(item.planDate)}`, `Originally scheduled for ${formatMonthDay(item.planDate)}`) : null,
    item.note ? escapeHtml(item.note) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return `<div class="makeup-row${item.status === 'done' ? ' done' : ''}">
    <input type="checkbox" ${item.status === 'done' ? 'checked' : ''} data-makeup-toggle="${item.id}"
           title="勾上表示已经补完了" />
    <span class="record-code">${code ? escapeHtml(code) : '—'}</span>
    <span class="makeup-name">
      ${title}
      <span class="makeup-src src-${item.platform}">${MAKEUP_PLATFORM_LABELS[item.platform] ?? '自定义'}</span>
      ${item.solved && item.status !== 'done' ? '<span class="makeup-ok" title="你在提交记录里已经通过这道题了">已通过</span>' : ''}
    </span>
    <span>${ratingBadge(item.rating)}</span>
    <span class="makeup-meta">${meta}</span>
    <button type="button" class="btn small" data-makeup-edit="${item.id}">编辑</button>
    <button type="button" class="btn small" data-makeup-del="${item.id}">删除</button>
  </div>`;
}

$('makeup-tabs')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-makeup-status]');
  if (!button) return;
  state.makeup.status = button.dataset.makeupStatus;
  loadMakeup();
});

$('makeup-add')?.addEventListener('click', () => toggleMakeupEditor(true));
$('makeup-cancel')?.addEventListener('click', () => toggleMakeupEditor(false));

function toggleMakeupEditor(open) {
  const editor = $('makeup-editor');
  if (!editor) return;
  editor.classList.toggle('hidden', !open);
  if (open) {
    $('makeup-note').value = '';
    const text = $('makeup-text');
    text.value = '';
    text.focus();
  }
}

$('makeup-save')?.addEventListener('click', async () => {
  const text = $('makeup-text').value.trim();
  if (!text) {
    $('makeup-text').focus();
    return;
  }
  const note = $('makeup-note').value.trim();
  setStatus('正在添加…', { busy: true });
  try {
    const data = await postJson('/api/makeup', { handle: state.handle, text, note });
    setStatus('');
    toggleMakeupEditor(false);
    // 加完切到「待补」才看得见刚加的东西（已补页是空的，容易让人以为没加上）
    state.makeup.status = 'todo';
    await loadMakeup();
    const skipped = data.skipped ? `，${data.skipped} 道已经在清单里了` : '';
    showHint(`加了 ${data.added} 道${skipped}。`);
  } catch (error) {
    setStatus('');
    showHint(error.message, true);
  }
});

$('makeup-collect')?.addEventListener('click', async () => {
  setStatus('正在收题…', { busy: true });
  state.makeup.collectedSig = null; // 手动点就强制重算一次
  const added = await collectMakeupFromSchedule({ force: true });
  setStatus('');
  await loadMakeup();
  showHint(
    added ? `收进来 ${added} 道没做完的题。` : '没有新收进来的：日程里过了日子还没打勾的题都在清单里了。',
  );
});

$('makeup-clear-done')?.addEventListener('click', async () => {
  try {
    const data = await postJson('/api/makeup/clear-done', { handle: state.handle });
    state.makeup.items = data.items ?? [];
    renderMakeup();
    showHint(`清掉了 ${data.removed} 道已补的题。`);
  } catch (error) {
    showHint(error.message, true);
  }
});

$('makeup-list')?.addEventListener('click', async (event) => {
  const editButton = event.target.closest('[data-makeup-edit]');
  const delButton = event.target.closest('[data-makeup-del]');
  const toggle = event.target.closest('[data-makeup-toggle]');

  try {
    if (toggle) {
      const id = Number(toggle.dataset.makeupToggle);
      await postJson(
        `/api/makeup/${id}`,
        { status: toggle.checked ? 'done' : 'todo' },
        'PATCH',
      );
      await loadMakeup();
      return;
    }

    if (editButton) {
      const id = Number(editButton.dataset.makeupEdit);
      const item = state.makeup.items.find((row) => row.id === id);
      if (!item) return;
      const next = await makeupEditDialog(item);
      if (!next) return;
      await postJson(`/api/makeup/${id}`, next, 'PATCH');
      await loadMakeup();
      showHint('改好了。');
      return;
    }

    if (delButton) {
      const id = Number(delButton.dataset.makeupDel);
      const item = state.makeup.items.find((row) => row.id === id);
      if (!item) return;
      const ok = window.confirm(`把「${item.title}」从待补题里删掉？`);
      if (!ok) return;
      await postJson(`/api/makeup/${id}`, {}, 'DELETE');
      await loadMakeup();
      showHint(
        item.origin === 'auto'
          ? '删掉了。这道是自动收进来的，删了之后不会再收回来。'
          : '删掉了。',
      );
    }
  } catch (error) {
    showHint(error.message, true);
  }
});

/** 改一道待补题：题名 / 链接 / 备注。和加队员那个弹框同一种做法。 */
function makeupEditDialog(item) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.id = 'makeup-edit-dialog';
    wrap.className = 'team-dialog-backdrop';
    wrap.innerHTML = `
      <div class="team-dialog" role="dialog" aria-modal="true">
        <h3>改这道题</h3>
        <label class="team-field">
          <span>题名</span>
          <input id="mk-title" type="text" value="${escapeHtml(item.title)}" />
        </label>
        <label class="team-field">
          <span>链接 <em>选填</em></span>
          <input id="mk-url" type="text" placeholder="https://…" value="${escapeHtml(item.url ?? '')}" />
        </label>
        <label class="team-field">
          <span>备注 <em>选填</em></span>
          <input id="mk-note" type="text" placeholder="例如：卡在第三步，看题解" value="${escapeHtml(item.note ?? '')}" />
        </label>
        <div class="team-dialog-actions">
          <button type="button" class="btn" id="mk-cancel">取消</button>
          <button type="button" class="btn primary" id="mk-ok">保存</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(result);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(null);
      }
    };
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('click', (event) => {
      if (event.target === wrap) finish(null);
    });
    $('mk-cancel').addEventListener('click', () => finish(null));
    $('mk-ok').addEventListener('click', () => {
      const title = $('mk-title').value.trim();
      if (!title) {
        $('mk-title').focus();
        return;
      }
      finish({
        title,
        url: $('mk-url').value.trim(),
        note: $('mk-note').value.trim(),
      });
    });
    $('mk-title').focus();
  });
}

/**
 * 自动收题：把训练日程里「日子已经过了、但还没打勾」的题收进待补题。
 *
 * 为什么要前端来算：日程（哪天做哪几题）是 buildSchedule 按计划和休息日在浏览器里
 * 排出来的，服务端并没有这份数据。与其把排期逻辑再抄一份到后端（两份必然会漂），
 * 不如在这里算好报上去，服务端只管去重入库。
 *
 * 每次重排日程都会调到这儿，所以用一个签名挡一道：内容没变就不发请求。
 * 返回这次新收进来几道。
 */
async function collectMakeupFromSchedule({ force = false } = {}) {
  const days = state.schedule?.days;
  if (!Array.isArray(days) || !days.length) return 0;

  const today = dateKey(new Date());
  const overdue = [];
  for (const day of days) {
    if (day.date >= today) continue; // days 是按日期升序的，过去的都在前面
    for (const problem of day.problems ?? []) {
      const key = `${problem.contestId}-${problem.index}`;
      if (state.done.has(key)) continue;
      overdue.push({
        problemKey: key,
        title: problem.name ?? key,
        url: problem.url ?? null,
        platform: problem.platform ?? 'codeforces',
        rating: problem.rating ?? null,
        date: day.date,
      });
    }
  }
  if (!overdue.length) return 0;

  // 只收最近的 200 道：日程排到 60 周，真按 200 天前一路收进来会把清单淹掉
  const items = overdue.slice(-200);
  const sig = items.map((item) => item.problemKey).join(',');
  if (!force && sig === state.makeup.collectedSig) return 0;
  state.makeup.collectedSig = sig;

  try {
    const data = await postJson('/api/makeup/collect', { handle: state.handle, items });
    return data.added ?? 0;
  } catch {
    // 收不上就算了（比如刚好断网），下次重排日程还会再试；签名回退让它可以重试
    state.makeup.collectedSig = null;
    return 0;
  }
}

/** 做过的题：按首次通过时间从近到远，每次加载 100 道。 */
function renderSolved() {
  const list = state.solved ?? [];
  // 题库里查不到的题（gym、很早的比赛）没有难度和标签，刷训练记录没意义：
  // 列表里不显示，只在上面标一句有多少道，避免看着像数据丢了。
  const visible = list.filter((item) => item.rating != null);
  const missing = list.length - visible.length;
  $('solved-summary').textContent =
    `一共通过 ${state.solvedTotal} 道题，下面是最近的 ${visible.length} 道（按通过时间从近到远）。` +
    (missing ? `另有 ${missing} 道题在题库里查不到（没有难度标签），已隐藏。` : '');
  $('solved-list').innerHTML = visible
    .map(
      (item) => `<div class="record-row">
        <span class="record-time">${
          item.firstAcAt ? new Date(item.firstAcAt * 1000).toLocaleDateString(intlLocale) : '—'
        }</span>
        <span class="record-name">
          <span class="record-code">${problemCodeText(item)}</span>
          <a href="${problemHref(item)}"
             target="_blank" rel="noreferrer">${escapeHtml(item.name ?? '（题库里没有这道题）')}</a>${platformBadge(item)}
        </span>
        <span>${ratingBadge(item.rating)}</span>
        <span class="problem-tags">${tagSpans(item.tags, 2)}</span>
      </div>`,
    )
    .join('');
  $('solved-more').classList.toggle('hidden', list.length >= state.solvedTotal);
}

async function loadSolved({ append = false } = {}) {
  if (!state.handle) return;
  try {
    const offset = append ? state.solved.length : 0;
    const data = await getJson(
      `/api/solved?handle=${encodeURIComponent(state.handle)}&limit=100&offset=${offset}`,
    );
    state.solved = append ? [...state.solved, ...data.solved] : data.solved;
    state.solvedTotal = data.total;
    renderSolved();
    markViewReady('panel-records');
  } catch (error) {
    markViewReady('panel-records');
    $('solved-summary').textContent = `读取做题记录失败：${error.message}`;
  }
}

$('solved-more').addEventListener('click', () => loadSolved({ append: true }));

// ---------- 我的题单：把攒下来的题单存在本地，逐题勾进度 ----------
// 「拼好题」一键存进来，或者从别处复制一段文本贴进来（解析在服务端，认三家的题号）。
const listState = { all: [], currentId: null, items: [], editing: null };

async function loadLists({ keepCurrent = true } = {}) {
  try {
    const data = await getJson('/api/lists');
    listState.all = data.lists ?? [];
    if (!listState.all.length) {
      listState.currentId = null;
      listState.items = [];
      renderLists();
      markViewReady('panel-lists');
      return;
    }
    if (!keepCurrent || !listState.all.some((list) => list.id === listState.currentId)) {
      listState.currentId = listState.all[0].id;
    }
    await loadListItems(listState.currentId);
  } catch (error) {
    $('lists-summary').textContent = `题单读取失败：${error.message}`;
  }
}

async function loadListItems(id) {
  const data = await getJson(`/api/lists/${id}`);
  listState.currentId = id;
  listState.items = data.items ?? [];
  renderLists();
  markViewReady('panel-lists');
}

function renderLists() {
  const select = $('lists-select');
  if (!listState.all.length) {
    select.innerHTML = '<option value="">（还没有题单）</option>';
    $('lists-items').innerHTML =
      '<p class="subtle">还没有题单。点「新建题单」把复制来的题单贴进去，或者到「拼好题」里拼一套再点「存成题单」。</p>';
    $('lists-summary').textContent = '把「拼好题」拼出来的一套存进来，或者从别处复制的题单直接贴进来。';
    $('lists-copy-todo').disabled = true;
    $('lists-delete').disabled = true;
    $('lists-append').disabled = true;
    return;
  }
  $('lists-copy-todo').disabled = false;
  $('lists-delete').disabled = false;
  $('lists-append').disabled = false;
  select.innerHTML = listState.all
    .map(
      (list) =>
        `<option value="${list.id}"${list.id === listState.currentId ? ' selected' : ''}>${escapeHtml(list.name)}　${list.done}/${list.total}</option>`,
    )
    .join('');

  const current = listState.all.find((list) => list.id === listState.currentId);
  const left = current ? current.total - current.done : 0;
  $('lists-summary').textContent = current
    ? `${current.name}：共 ${current.total} 道，做完 ${current.done} 道${left ? `，还剩 ${left} 道` : '，已经全做完了'}。`
    : '';

  $('lists-items').innerHTML = listState.items
    .map(
      (item) => `<div class="bank-row${item.done ? ' done' : ''}">
        <input type="checkbox" ${item.done ? 'checked' : ''}
               data-list-contest="${item.contestId}" data-list-index="${item.index}" />
        <span class="record-code">${escapeHtml(item.code)}</span>
        <span class="bank-name"><a href="${item.url}" target="_blank" rel="noreferrer">${escapeHtml(item.name)}</a>${platformBadge(item)}</span>
        <span>${ratingBadge(item.rating)}</span>
        <button type="button" class="btn" data-list-remove="${item.contestId}-${item.index}"
                style="padding:3px 9px;font-size:12px">移除</button>
      </div>`,
    )
    .join('');
}

// ---------------------------------------------------------------------------
// 团队训练
//
// 和单人计划最大的差别：这里没有「当前登录的人」这个概念，一屏上同时要看三个人。
// 所以界面按「先选队伍 → 看队员 → 看分工 → 看排题」四段往下排，
// 不用 tab 切来切去（数据量小，一屏放得下，切 tab 反而要多点好几下）。
// ---------------------------------------------------------------------------

async function loadTeams() {
  try {
    const data = await getJson('/api/team');
    state.team.teams = data.teams ?? [];
    state.team.loaded = true;
    if (state.team.teams.length) {
      const stillThere = state.team.teams.some((t) => t.id === state.team.current);
      if (!stillThere) state.team.current = state.team.teams[0].id;
      await loadTeamDetail(state.team.current, { keepPlan: true });
    } else {
      state.team.current = null;
      state.team.detail = null;
      state.team.plan = null;
    }
    renderTeam();
    markViewReady('panel-team');
  } catch (error) {
    state.team.error = error.message;
    renderTeam();
  }
}

async function loadTeamDetail(id, { keepPlan = false } = {}) {
  if (!id) return;
  const detail = await getJson(`/api/team/${encodeURIComponent(id)}`);
  state.team.current = id;
  state.team.detail = detail;
  state.team.error = null;
  // 切队伍时旧队伍的排题结果就失效了，清掉免得看串；分工草稿同理
  state.team.plan = null;
  state.team.assignDraft = null;
  state.team.assignDirty = false;
  renderTeam();
  markViewReady('panel-team');
  if (keepPlan) return;
}

async function createTeam() {
  const name = await askDialog({
    title: '新建队伍',
    hint: '给队伍起个名字，比如「ACM 集训队」或你们学校的队名。',
    value: '我的队伍',
    placeholder: '队伍名字',
    confirmText: '创建',
    allowEmpty: false,
  });
  if (name === null || !name.trim()) return;
  try {
    const { team } = await postJson('/api/team', { name: name.trim() });
    state.team.current = team.id;
    await loadTeams();
  } catch (error) {
    state.team.error = error.message;
    renderTeam();
  }
}

async function renameTeam() {
  const current = state.team.teams.find((t) => t.id === state.team.current);
  if (!current) return;
  const name = await askDialog({
    title: '改队名',
    value: current.name,
    confirmText: '保存',
    allowEmpty: false,
  });
  if (name === null || !name.trim()) return;
  try {
    await postJson(`/api/team/${current.id}`, { name: name.trim() }, 'PATCH');
    await loadTeams();
  } catch (error) {
    state.team.error = error.message;
    renderTeam();
  }
}

async function deleteTeam() {
  const current = state.team.teams.find((t) => t.id === state.team.current);
  if (!current) return;
  // 说清楚「只删队伍、不动训练数据」——不然用户会怕把队友的进度删了
  if (!window.confirm(`删除队伍「${current.name}」？\n\n只删这支队伍和它的分工记录，队员各自的训练计划、做题进度都不动。`)) {
    return;
  }
  try {
    await postJson(`/api/team/${current.id}`, {}, 'DELETE');
    state.team.current = null;
    state.team.plan = null;
    await loadTeams();
  } catch (error) {
    state.team.error = error.message;
    renderTeam();
  }
}

/** 「加入」按钮改成开弹框：三个平台分开填，不然只能抓到 CF。 */
function addTeamMember() {
  if (!state.team.current) return;
  // 页面上那个输入框已经打了字，就别让它白打：直接预填进弹框
  const preset = $('team-member-input')?.value.trim() ?? '';
  teamMemberDialog(preset);
}

async function removeTeamMember(handle) {
  const teamId = state.team.current;
  if (!teamId) return;
  try {
    await postJson(
      `/api/team/${teamId}/members?handle=${encodeURIComponent(handle)}`,
      {},
      'DELETE',
    );
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    state.team.error = error.message;
    renderTeam();
  }
}

async function reassignAxes() {
  const teamId = state.team.current;
  if (!teamId) return;
  state.team.busy = true;
  renderTeam();
  try {
    await postJson(`/api/team/${teamId}/assign`, {});
    // 机器重算会清掉「手动改过」的标记，草稿也跟着重置
    state.team.assignDraft = null;
    state.team.assignDirty = false;
    setStatus('方向已重新分配');
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    setStatus(`分配失败：${error.message}`);
    state.team.error = error.message;
  } finally {
    state.team.busy = false;
    renderTeam();
  }
}

/** 保存手动改过的分工。存完服务端会打 custom 标记，自动重算不再覆盖。 */
async function saveAssignment() {
  const teamId = state.team.current;
  const draft = state.team.assignDraft;
  if (!teamId || !draft) return;
  const assignments = [];
  for (const [axis, entry] of Object.entries(draft)) {
    if (entry.main) assignments.push({ handleKey: entry.main, axis, kind: 'main' });
    for (const handleKey of entry.sub) assignments.push({ handleKey, axis, kind: 'sub' });
  }
  try {
    await postJson(`/api/team/${teamId}/assign/custom`, { assignments });
    state.team.assignDirty = false;
    state.team.plan = null; // 分工变了，旧排题结果作废
    setStatus('分工已保存，之后不会再被自动重算覆盖');
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    setStatus(`保存失败：${error.message}`);
  }
}

/** 设队员的手动实力（相当于 CF 多少分）。空串 = 清除，回到 CF 实分。 */
async function setMemberStrength(handleKey) {
  const teamId = state.team.current;
  if (!teamId) return;
  const detail = state.team.detail;
  const member = (detail?.members ?? []).find((m) => m.handleKey === handleKey);
  const current = member?.strength ? String(member.strength) : '';
  const value = await askDialog({
    title: `设定 ${handleKey} 的实力`,
    hint: member?.ratingSource === 'manual'
      ? `现在标的是 <b>≈ CF ${member.strength}</b>。填新数字覆盖，留空清除（回到 CF 实分）。`
      : '不打 CF 的队友在这里标一个「相当于 CF 多少分」（500–4000），排题和知识画像都按它算。CF 上有实分的人不用标。',
    value: current,
    placeholder: '例如 1600',
    confirmText: '保存',
  });
  if (value === null) return;
  const trimmed = value.trim();
  if (trimmed && (!Number.isFinite(Number(trimmed)) || Number(trimmed) < 500 || Number(trimmed) > 4000)) {
    setStatus('实力值要是 500 到 4000 之间的数字');
    return;
  }
  try {
    await postJson(`/api/team/${teamId}/strength`, {
      handle: handleKey,
      strength: trimmed === '' ? null : Number(trimmed),
    });
    state.team.assignDraft = null; // 实力变了画像会变，草稿重建
    setStatus(trimmed ? `${handleKey} 的实力已标为 ≈ CF ${trimmed}` : `${handleKey} 的手动实力已清除`);
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    setStatus(`设置失败：${error.message}`);
  }
}

async function generateTeamPlan() {
  const teamId = state.team.current;
  if (!teamId) return;
  const perMember = Math.min(50, Math.max(1, Number($('team-per-member').value) || 6));
  const target = Math.min(4000, Math.max(800, Number($('team-target').value) || 1900));
  state.team.perMember = perMember;
  state.team.target = target;
  state.team.busy = true;
  renderTeam();
  try {
    setStatus('正在按分工排题…', { busy: true });
    const data = await getJson(
      `/api/team/${encodeURIComponent(teamId)}/plan?perMember=${perMember}&target=${target}`,
    );
    state.team.plan = data;
    setStatus(`排好了：${data.members.length} 人各 ${perMember} 道`);
  } catch (error) {
    setStatus(`排题失败：${error.message}`);
    state.team.error = error.message;
  } finally {
    state.team.busy = false;
    renderTeam();
  }
}

/** 八个方向的固定顺序，显示用。和 lib/knowledge.js 的 KNOWLEDGE_AXES 保持一致。 */
const TEAM_AXES = [
  '基础与模拟',
  '数据结构',
  '图论与树',
  '动态规划',
  '数学',
  '字符串',
  '搜索与构造',
  '贪心与思维',
];

/**
 * 总览表下面那行提醒：谁缺平台。
 * 缺平台不是小毛病——知识画像只吃得到已有平台的题，缺一个平台的人会被算得偏弱，
 * 分方向时容易把好手分到边角。所以这里明确点出「谁缺什么、去哪补」。
 */
function overviewPlatformWarning(members) {
  const gaps = [];
  for (const m of members) {
    const counts = m.platformCounts ?? {};
    const missing = [];
    if (!counts.atcoder) missing.push('AtCoder');
    if (!counts.luogu) missing.push('洛谷');
    if (missing.length) gaps.push({ name: m.display, missing, key: m.handleKey });
  }
  if (!gaps.length) return '';
  return `<p class="team-warn">
    ${gaps
      .map((g) => `<b>${escapeHtml(g.name)}</b> 缺 ${g.missing.map((x) => escapeHtml(x)).join(' 和 ')} 数据`)
      .join('；')}
    。缺的平台会让知识画像只反映剩下的平台，分方向时会被算得偏弱——点队员卡片上的
    「补抓平台数据」补上。
  </p>`;
}

/**
 * 自己实现的 prompt——**Electron 里 `window.prompt()` 会直接抛
 * "prompt() is not supported."**（`alert` / `confirm` 是支持的，唯独 prompt 被砍了）。
 * 所以在桌面版里凡是走 prompt 的入口都「点了没反应」，控制台里才看得到那个异常。
 * 网页版能跑、桌面版不能，就是踩在这里。
 *
 * 返回 Promise：确定给字符串（可能是空串），取消或点遮罩给 null。
 * 用法：`const name = await askDialog({ title: '给队伍起个名字', value: '我的队伍' });`
 *      `if (name === null) return;`
 */
function askDialog({
  title = '请输入',
  hint = '',
  value = '',
  placeholder = '',
  confirmText = '确定',
  allowEmpty = true,
} = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'team-dialog-backdrop ask-dialog-backdrop';
    wrap.innerHTML = `
      <div class="team-dialog" role="dialog" aria-modal="true">
        <h3>${escapeHtml(title)}</h3>
        ${hint ? `<p class="hint">${hint}</p>` : ''}
        <label class="team-field">
          <input id="ask-input" type="text" autocomplete="off"
                 placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" />
        </label>
        <div class="team-dialog-actions">
          <button type="button" class="btn" id="ask-cancel">取消</button>
          <button type="button" class="btn primary" id="ask-ok">${escapeHtml(confirmText)}</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);

    let done = false;
    const finish = (result) => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
      resolve(result);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(null);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        finish($('ask-input').value);
      }
    };
    // Esc / Enter 挂在 document 上：没人点输入框时也能关掉
    document.addEventListener('keydown', onKey, true);
    wrap.addEventListener('click', (event) => {
      if (event.target === wrap) finish(null);
    });
    $('ask-cancel').addEventListener('click', () => finish(null));
    $('ask-ok').addEventListener('click', () => {
      const text = $('ask-input').value;
      // 不允许留空时（比如队名）就留在框里，别把空值放回去
      if (!allowEmpty && !text.trim()) {
        $('ask-input').focus();
        return;
      }
      finish(text);
    });
    const input = $('ask-input');
    input.focus();
    input.select();
  });
}

/** 加队员的小弹框：名字必填（随便填），各平台账号都选填。 */
function teamMemberDialog(preset = '') {
  // 不用 <dialog>：项目里其他地方都是自己拼的浮层，跟着现有做法省得样式不一致
  const existing = $('team-member-dialog');
  if (existing) existing.remove();

  const wrap = document.createElement('div');
  wrap.id = 'team-member-dialog';
  wrap.className = 'team-dialog-backdrop';
  wrap.innerHTML = `
    <div class="team-dialog" role="dialog" aria-modal="true" aria-labelledby="team-dialog-title">
      <h3 id="team-dialog-title">加入队员</h3>
      <p class="hint">名字随便填，一个人一个名字就行。如果这个名字正好是他的
        <b>Codeforces 用户名</b>，会自动抓分数和做题记录；不打 CF 的人（或者想用中文名）直接写名字，
        加完在成员卡片上标一个「手动实力」即可参与排题。</p>
      <label class="team-field">
        <span>队友名字 <b class="req">必填</b></span>
        <input id="tm-name" type="text" placeholder="例如 tourist，或者 阿杰 / 小李" autocomplete="off" />
      </label>
      <p class="hint">下面几项全是选填：填对了会顺手把数据抓回来，填错或者查不到就直接<b>跳过</b>，人照样加进队伍，
        之后在成员卡片上点「补抓平台数据」还能再补。</p>
      <label class="team-field">
        <span>AtCoder 用户名 <em>选填</em></span>
        <input id="tm-atcoder" type="text" placeholder="例如 chokudai" autocomplete="off" />
      </label>
      <label class="team-field">
        <span>洛谷 UID <em>选填</em></span>
        <input id="tm-luogu" type="text" placeholder="主页地址里的数字，例如 123456" autocomplete="off" />
      </label>
      <label class="team-field">
        <span>QOJ 用户名 <em>选填</em></span>
        <input id="tm-qoj" type="text" placeholder="例如 Qingyu（数据要登录，只作链接）" autocomplete="off" />
      </label>
      <label class="team-field">
        <span>手动实力 <em>不打 CF 才填</em></span>
        <input id="tm-strength" type="text" placeholder="相当于 CF 多少分，例如 1600" autocomplete="off" />
      </label>
      <label class="team-field">
        <span>队内角色</span>
        <select id="tm-role">
          <option value="member">队员</option>
          <option value="leader">队长</option>
          <option value="coach">教练</option>
        </select>
      </label>
      <div class="team-dialog-actions">
        <button type="button" class="btn" id="tm-cancel">取消</button>
        <button type="button" class="btn primary" id="tm-confirm">加入</button>
      </div>
      <p class="hint team-dialog-note" id="tm-note"></p>
    </div>`;

  document.body.appendChild(wrap);
  const close = () => wrap.remove();
  wrap.addEventListener('click', (event) => {
    if (event.target === wrap) close();
  });
  $('tm-cancel').addEventListener('click', close);
  $('tm-confirm').addEventListener('click', () => submitTeamMember(close));
  $('tm-name').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') submitTeamMember(close);
  });
  if (preset) $('tm-name').value = preset;
  $('tm-name').focus();
}

/** 提交加人表单。抓取可能要十几秒，所以按钮要禁用并说明在等什么。 */
async function submitTeamMember(close) {
  const teamId = state.team.current;
  if (!teamId) return;
  const handle = $('tm-name').value.trim();
  if (!handle) {
    $('tm-note').textContent = '至少填一个名字，随便写就行。';
    $('tm-name').focus();
    return;
  }
  const atcoder = $('tm-atcoder').value.trim();
  const luogu = $('tm-luogu').value.trim();
  const qoj = $('tm-qoj')?.value.trim() ?? '';
  const strengthRaw = $('tm-strength')?.value.trim() ?? '';
  if (strengthRaw && (!Number.isFinite(Number(strengthRaw)) || Number(strengthRaw) < 500 || Number(strengthRaw) > 4000)) {
    $('tm-note').textContent = '手动实力要是 500 到 4000 之间的数字（不打 CF 才填）。';
    $('tm-strength').focus();
    return;
  }
  const strength = strengthRaw ? Number(strengthRaw) : undefined;
  const role = $('tm-role').value;

  const confirm = $('tm-confirm');
  const note = $('tm-note');
  confirm.disabled = true;
  confirm.textContent = '读取中…';
  // 名字像 CF 用户名才值得去抓；中文名 / 带空格的名字 CF 上不可能有，直接跳过省一次请求
  const cfLike = /^[!-~]+$/.test(handle);
  const waiting = cfLike ? ['CF'] : [];
  if (atcoder) waiting.push('AtCoder');
  if (luogu) waiting.push('洛谷');
  note.textContent = waiting.length
    ? `正在读取 ${waiting.join(' / ')} 的数据，可能要十几秒…`
    : '正在加入…';

  try {
    const result = await postJson(`/api/team/${teamId}/members`, {
      handle,
      role,
      atcoder: atcoder || undefined,
      luogu: luogu || undefined,
      qoj: qoj || undefined,
      strength,
    });
    close();
    const presetBox = $('team-member-input');
    if (presetBox) presetBox.value = '';
    setStatus(result.message ?? `${handle} 已加入队伍`);
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    note.textContent = `加入失败：${error.message}`;
    confirm.disabled = false;
    confirm.textContent = '加入';
  }
}

/** 补抓某个成员缺的平台数据。 */
async function resyncTeamMember(handleKey) {
  const teamId = state.team.current;
  if (!teamId) return;
  const atcoder = await askDialog({
    title: '补抓 AtCoder 数据',
    hint: `填 <b>${escapeHtml(handleKey)}</b> 的 AtCoder 用户名，留空则跳过 AtCoder。`,
    placeholder: 'AtCoder 用户名',
  });
  if (atcoder === null) return;
  const luogu = await askDialog({
    title: '补抓洛谷数据',
    hint: `填 <b>${escapeHtml(handleKey)}</b> 的洛谷 UID（主页地址里的数字），留空则跳过洛谷。`,
    placeholder: '例如 123456',
  });
  if (luogu === null) return;
  if (!atcoder.trim() && !luogu.trim()) return;

  state.team.busy = true;
  renderTeam();
  setStatus(`正在补抓 ${handleKey} 的平台数据…`, { busy: true });
  try {
    const result = await postJson(`/api/team/${teamId}/refresh`, {
      handle: handleKey,
      atcoder: atcoder.trim(),
      luogu: luogu.trim(),
    });
    setStatus(result.message ?? `${handleKey} 数据已更新`);
    await loadTeamDetail(teamId, { keepPlan: true });
  } catch (error) {
    setStatus(`补抓失败：${error.message}`);
  } finally {
    state.team.busy = false;
    renderTeam();
  }
}

function renderTeam() {
  const team = state.team;
  const select = $('team-select');
  const busy = team.busy;

  if (team.error) {
    $('team-empty').classList.remove('hidden');
    $('team-empty').innerHTML = `<p class="team-error">${escapeHtml(team.error)}</p>`;
    $('team-body').classList.add('hidden');
    if (select) select.innerHTML = '<option value="">（读取失败）</option>';
    return;
  }

  if (!team.teams.length) {
    $('team-empty').classList.remove('hidden');
    $('team-empty').innerHTML =
      '<p>还没有队伍。点上面的「新建队伍」，然后把队友的账号加进来。</p>';
    $('team-body').classList.add('hidden');
    if (select) select.innerHTML = '<option value="">（没有队伍）</option>';
    return;
  }

  $('team-empty').classList.add('hidden');
  $('team-body').classList.remove('hidden');

  select.innerHTML = team.teams
    .map(
      (t) =>
        `<option value="${t.id}"${t.id === team.current ? ' selected' : ''}>${escapeHtml(t.name)}（${t.memberCount} 人）</option>`,
    )
    .join('');

  const detail = team.detail;
  if (!detail) return;
  const members = detail.members ?? [];

  // ---- 队员卡片 ----
  $('team-members').innerHTML = members.length
    ? members.map((m) => {
        const roleLabel = { leader: '队长', coach: '教练', member: '队员' }[m.role] ?? '队员';
        const last = m.lastActive
          ? `${m.lastActive} 还在动`
          : '还没有做题记录';
        const accounts = m.accounts ?? {};
        // 平台覆盖：缺哪个平台就把标签标灰——画像只有 CF 的题，分方向时会被看扁，
        // 所以这件事必须显眼，不能让用户以为「已解 0」就是真的没做过。
        const counts = m.platformCounts ?? {};
        const chips = [
          { key: 'codeforces', label: 'CF', count: counts.codeforces ?? 0 },
          { key: 'atcoder', label: 'AtCoder', count: counts.atcoder ?? 0 },
          { key: 'luogu', label: '洛谷', count: counts.luogu ?? 0 },
        ]
          .map((p) => {
            const missing = p.count === 0;
            const title = missing
              ? p.key === 'codeforces'
                ? '没有 CF 数据：加人时名字填成 CF 用户名才会抓'
                : `没有${p.label}数据：${p.key === 'atcoder' ? '加人时填 AtCoder 用户名' : '加人时填洛谷 UID'}后可抓`
              : `${p.label} 通过 ${p.count} 题`;
            return `<span class="platform-chip${missing ? ' missing' : ''}" title="${escapeHtml(title)}">${p.label} ${p.count}</span>`;
          })
          .join('');
        // QOJ 抓不了数据（要登录），绑定了就给个主页链接
        const qojChip = accounts.qoj
          ? `<a class="platform-chip qoj" href="https://qoj.ac/user/profile/${encodeURIComponent(accounts.qoj)}"
              target="_blank" rel="noreferrer" title="QOJ：${escapeHtml(accounts.qoj)}（数据要登录，点开主页自己看）">QOJ ${escapeHtml(accounts.qoj)}</a>`
          : '';
        // 手动实力：不打 CF 的队友由教练标「相当于 CF xxx」，排题按它算
        const strengthChip =
          m.ratingSource === 'manual'
            ? `<span class="strength-chip" title="手动标注的实力——不打 CF，排题和画像都按这个分算">≈ CF ${m.rating}</span>`
            : '';
        const needFix = (counts.atcoder ?? 0) === 0 || (counts.luogu ?? 0) === 0;
        return `<div class="team-member-card">
          <div class="team-member-top">
            <b>${escapeHtml(m.display)}</b>
            <span class="team-role">${roleLabel}</span>
            <button type="button" class="btn tiny" data-team-strength="${escapeHtml(m.handleKey)}"
                    title="给不打 CF 的队友标一个「相当于 CF 多少分」">${m.strength != null ? '改实力' : '设实力'}</button>
            <button type="button" class="btn members-remove" data-team-remove="${escapeHtml(m.handleKey)}"
                    ${busy ? 'disabled' : ''}>移出</button>
          </div>
          <div class="team-member-stat">
            ${ratingBadge(m.rating)}
            ${strengthChip}
            <span>做题 <b>${m.solvedCount}</b></span>
            <span>近 7 天 <b>${m.solvedThisWeek}</b></span>
          </div>
          <div class="platform-chips">${chips}${qojChip}</div>
          <div class="team-member-last">${escapeHtml(last)}</div>
          ${needFix
            ? `<button type="button" class="btn tiny team-resync" data-team-resync="${escapeHtml(m.handleKey)}"
                       data-team-atcoder="${escapeHtml(accounts.atcoder ?? '')}"
                       data-team-luogu="${escapeHtml(accounts.luogu ?? '')}"
                       ${busy ? 'disabled' : ''}>补抓平台数据</button>`
            : ''}
        </div>`;
      }).join('')
    : '<p class="subtle">还没有队员。在上面填个名字（随便写），点「加入」。</p>';

  // ---- 分工矩阵：八个方向 × 谁主攻 ----
  // 用矩阵而不是每人一张卡：分工的意义就是「不重叠」，一眼扫一列就知道
  // 每个方向归谁，比分开看三张卡更容易发现"两个人撞了"。
  // 现在能直接改：主攻是下拉框，副攻点名字切换；保存后服务端会打上
  // 「手动改过」的标记，自动重算不再覆盖它。
  if (!members.length) {
    $('team-assignment').innerHTML = '<p class="subtle">先加队员，再分配方向。</p>';
  } else {
    // 草稿只在第一次（或放弃修改/重算之后）从服务端数据建，改动作改草稿
    if (!state.team.assignDraft) {
      const assignList = team.plan?.assignment ?? detail.assignment ?? [];
      const draft = {};
      for (const axis of TEAM_AXES) draft[axis] = { main: null, sub: [] };
      for (const a of assignList) {
        for (const axis of a.main ?? []) if (draft[axis]) draft[axis].main = a.handleKey;
        for (const axis of a.sub ?? []) {
          if (draft[axis] && !draft[axis].sub.includes(a.handleKey)) draft[axis].sub.push(a.handleKey);
        }
      }
      state.team.assignDraft = draft;
    }
    const draft = state.team.assignDraft;
    const mainOptions = (selected) =>
      ['<option value="">待分配</option>']
        .concat(
          members.map(
            (m) =>
              `<option value="${escapeHtml(m.handleKey)}"${selected === m.handleKey ? ' selected' : ''}>${escapeHtml(m.display ?? m.handleKey)}</option>`,
          ),
        )
        .join('');
    $('team-assignment').innerHTML = `<div class="team-matrix">${TEAM_AXES.map((axis) => {
      const d = draft[axis];
      const subChips = members
        .map((m) => {
          const on = d.sub.includes(m.handleKey);
          const isMain = d.main === m.handleKey;
          return `<button type="button" class="axis-chip toggle${on ? ' on' : ''}" data-axis="${escapeHtml(axis)}"
            data-member="${escapeHtml(m.handleKey)}"${isMain ? ' disabled title="这个人已经是这个方向的主攻"' : ' title="点一下设为副攻 / 再点取消"'}>${escapeHtml(m.display ?? m.handleKey)}</button>`;
        })
        .join('');
      return `<div class="team-axis edit${d.main ? ' has-main' : ''}">
        <span class="team-axis-name">${escapeHtml(axis)}</span>
        <select class="team-axis-main-select" data-axis="${escapeHtml(axis)}" aria-label="${escapeHtml(axis)}主攻">${mainOptions(d.main)}</select>
        <div class="team-axis-subs">${subChips}</div>
      </div>`;
    }).join('')}</div>
    ${state.team.assignDirty
      ? `<div class="team-assign-actions">
          <button type="button" class="btn primary" id="team-assign-save">保存分工</button>
          <button type="button" class="btn" id="team-assign-cancel">放弃修改</button>
        </div>`
      : ''}
    <p class="hint">分工直接在表里改：下拉换主攻，点名字切副攻。一个人可以同时主攻几个方向，
      加新方向不会动之前排好的。改完点「保存分工」，
      保存后就不会因为加人或重算被自动覆盖；想全盘按数据重算，点右上角「重新分配方向」。</p>`;
  }

  // ---- 进度总览 ----
  $('team-overview').innerHTML = members.length
    ? `<table class="team-table">
        <thead><tr><th>队员</th><th>rating</th><th>累计做题</th><th>数据来源</th><th>近 7 天</th><th>强项</th><th>待补</th></tr></thead>
        <tbody>${members
          .map((m) => {
            const st = (m.strengths ?? [])
              .map((s) => `<span class="axis-chip">${escapeHtml(s.axis)}</span>`)
              .join('');
            const wk = (m.weaknesses ?? [])
              .map((s) => `<span class="axis-chip weak">${escapeHtml(s.axis)}</span>`)
              .join('');
            const counts = m.platformCounts ?? {};
            const src = [
              { key: 'codeforces', label: 'CF' },
              { key: 'atcoder', label: 'AT' },
              { key: 'luogu', label: 'LG' },
            ]
              .map((p) => {
                const n = counts[p.key] ?? 0;
                return `<span class="src-dot${n ? ' on' : ''}" title="${p.label} ${n} 题">${p.label}</span>`;
              })
              .join('');
            return `<tr>
              <td>${escapeHtml(m.display)}</td>
              <td>${m.rating ?? '—'}</td>
              <td>${m.solvedCount}</td>
              <td><div class="src-dots">${src}</div></td>
              <td>${m.solvedThisWeek}</td>
              <td>${st || '<span class="subtle">—</span>'}</td>
              <td>${wk || '<span class="subtle">—</span>'}</td>
            </tr>`;
          })
          .join('')}</tbody>
      </table>
      ${overviewPlatformWarning(members)}`
    : '<p class="subtle">还没有队员。</p>';

  // ---- 团队排题结果 ----
  const plan = team.plan;
  if (!plan || !plan.members?.length) {
    $('team-plan').innerHTML = members.length
      ? '<p class="subtle">点右上角「排题」，按队内分工给每个人排一份。</p>'
      : '';
    return;
  }
  $('team-plan').innerHTML = plan.members
    .map((m) => {
      const focusLabel = { main: '主攻', sub: '副', other: '综合' };
      const rows = m.problems
        .map(
          (p) => `<div class="bank-row">
            <span class="record-code">${escapeHtml(p.code)}</span>
            <span class="bank-name"><a href="${p.url}" target="_blank" rel="noreferrer">${escapeHtml(p.name)}</a>${platformBadge(p)}</span>
            <span>${ratingBadge(p.rating)}</span>
            <span class="focus-chip focus-${p.focus}">${focusLabel[p.focus] ?? ''}</span>
          </div>`,
        )
        .join('');
      return `<div class="team-plan-member">
        <div class="team-plan-head">
          <b>${escapeHtml(m.display)}</b>
          <span class="subtle">rating ${m.rating ?? '—'}　练习区间 ${m.band.lo}~${m.band.hi}</span>
          <span class="team-plan-main">主攻：${(m.main ?? []).map((a) => escapeHtml(a)).join('、') || '—'}</span>
        </div>
        ${rows}
      </div>`;
    })
    .join('');
}

function openListEditor(mode) {
  // mode: 'new' 新建题单，'append' 往当前题单里追加
  listState.editing = listState.all.length ? mode : 'new';
  $('lists-editor').classList.remove('hidden');
  $('lists-name').classList.toggle('hidden', listState.editing === 'append');
  $('lists-name').value = '';
  $('lists-text').value = '';
  $('lists-text').focus();
}

async function saveListEditor() {
  const text = $('lists-text').value.trim();
  if (!text) {
    $('lists-hint').textContent = '先贴点东西进来。';
    return;
  }
  try {
    if (listState.editing === 'append' && listState.currentId) {
      const result = await postJson(`/api/lists/${listState.currentId}/items`, { text });
      $('lists-hint').textContent = result.added
        ? `追加了 ${result.added} 道${result.unmatched.length ? `；没对上：${result.unmatched.join('、')}` : ''}`
        : `这些题已经在题单里了${result.unmatched.length ? `；没对上：${result.unmatched.join('、')}` : ''}`;
      await loadListItems(listState.currentId);
      listState.all = (await getJson('/api/lists')).lists ?? listState.all;
    } else {
      const result = await postJson('/api/lists', { name: $('lists-name').value.trim(), text });
      $('lists-hint').textContent = `存好了：${result.matched} 道题${result.unmatched.length ? `；没对上：${result.unmatched.join('、')}` : ''}`;
      listState.all = result.lists ?? listState.all;
      $('lists-editor').classList.add('hidden');
      await loadListItems(result.id);
      toast(`已存成题单（${result.matched} 道）`);
    }
  } catch (error) {
    $('lists-hint').textContent = error.message;
  }
}

async function toggleListItem(contestId, index, done) {
  try {
    await postJson(`/api/lists/${listState.currentId}/item`, { contestId, index, done });
    await loadListItems(listState.currentId);
    listState.all = (await getJson('/api/lists')).lists ?? listState.all;
    renderLists();
  } catch (error) {
    toast(`记录失败：${error.message}`, { error: true });
  }
}

async function removeListItem(contestId, index) {
  try {
    await postJson(`/api/lists/${listState.currentId}/item`, { contestId, index }, 'DELETE');
    await loadListItems(listState.currentId);
    listState.all = (await getJson('/api/lists')).lists ?? listState.all;
    renderLists();
  } catch (error) {
    toast(`移除失败：${error.message}`, { error: true });
  }
}

/** 把没做完的题目复制成 Markdown，接着贴到别处或者发给队友。 */
async function copyPendingListItems() {
  const pending = listState.items.filter((item) => !item.done);
  if (!pending.length) {
    toast('这个题单已经全做完了。');
    return;
  }
  const text = [
    `## ${listState.all.find((list) => list.id === listState.currentId)?.name ?? '题单'} · 还剩 ${pending.length} 题`,
    ...pending.map(
      (item, i) =>
        `${i + 1}. ${item.code} ${item.name}${item.rating ? ` · ${item.rating}` : ''} — ${item.url}`,
    ),
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    toast(`已复制没做完的 ${pending.length} 道题。`);
  } catch {
    toast('浏览器不让复制，手动选一下吧。', { error: true });
  }
}

$('lists-select')?.addEventListener('change', (event) => {
  if (event.target.value) loadListItems(Number(event.target.value));
});
$('lists-new')?.addEventListener('click', () => openListEditor('new'));
$('lists-append')?.addEventListener('click', () => openListEditor('append'));
$('lists-cancel')?.addEventListener('click', () => $('lists-editor').classList.add('hidden'));
$('lists-save')?.addEventListener('click', saveListEditor);
$('lists-copy-todo')?.addEventListener('click', copyPendingListItems);
$('lists-delete')?.addEventListener('click', async () => {
  if (!listState.currentId) return;
  const name = listState.all.find((list) => list.id === listState.currentId)?.name ?? '这个题单';
  if (!window.confirm(`删除「${name}」？里面的题目会一起删掉，题库和训练计划不受影响。`)) return;
  try {
    const result = await postJson(`/api/lists/${listState.currentId}`, {}, 'DELETE');
    listState.all = result.lists ?? [];
    listState.currentId = null;
    await loadLists({ keepCurrent: false });
    toast('题单已删除');
  } catch (error) {
    toast(`删除失败：${error.message}`, { error: true });
  }
});
$('lists-items')?.addEventListener('change', (event) => {
  const box = event.target.closest('[data-list-contest]');
  if (!box) return;
  toggleListItem(Number(box.dataset.listContest), box.dataset.listIndex, box.checked);
});
$('lists-items')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-list-remove]');
  if (!button) return;
  const [contestId, index] = button.dataset.listRemove.split('-');
  removeListItem(Number(contestId), index);
});

// ---------- 团队训练 ----------

$('team-select')?.addEventListener('change', (event) => {
  if (event.target.value) loadTeamDetail(event.target.value);
});
$('team-new')?.addEventListener('click', createTeam);
$('team-rename')?.addEventListener('click', renameTeam);
$('team-delete')?.addEventListener('click', deleteTeam);
$('team-add-member')?.addEventListener('click', addTeamMember);
// 输入框里按回车等于点「加入」，不然加三个人要点六下
$('team-member-input')?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    addTeamMember();
  }
});
$('team-reassign')?.addEventListener('click', reassignAxes);
$('team-generate')?.addEventListener('click', generateTeamPlan);
// 移出队员 / 补抓平台 / 设实力：事件委托，队员卡片是动态渲染的
$('team-members')?.addEventListener('click', (event) => {
  const removeButton = event.target.closest('[data-team-remove]');
  if (removeButton) {
    const handle = removeButton.dataset.teamRemove;
    if (!window.confirm(`把 ${handle} 移出队伍？\n\n只移出这支队伍，他的训练数据不动。`)) return;
    removeTeamMember(handle);
    return;
  }
  const resyncButton = event.target.closest('[data-team-resync]');
  if (resyncButton) resyncTeamMember(resyncButton.dataset.teamResync);
  const strengthButton = event.target.closest('[data-team-strength]');
  if (strengthButton) setMemberStrength(strengthButton.dataset.teamStrength);
});

// 分工矩阵的编辑：换主攻（select）、切副攻（chip）、保存 / 放弃
$('team-assignment')?.addEventListener('change', (event) => {
  const select = event.target.closest('select[data-axis]');
  if (!select || !state.team.assignDraft) return;
  const axis = select.dataset.axis;
  const handle = select.value || null;
  const draft = state.team.assignDraft;
  // 一个人可以同时主攻好几个方向。以前这里会自动把他在别处的主攻撤掉
  // （怕手滑），结果变成「给同一人加一个方向，之前的全被清空」——谁来负责
  // 几个方向是队伍自己说了算，页面上的「建议 1～2 个」只是参考，不是规则。
  draft[axis].main = handle;
  // 主攻就不再当同一方向的副攻
  draft[axis].sub = draft[axis].sub.filter((h) => h !== handle);
  state.team.assignDirty = true;
  renderTeam();
});
$('team-assignment')?.addEventListener('click', (event) => {
  const chip = event.target.closest('.axis-chip.toggle[data-axis]');
  if (chip && !chip.disabled && state.team.assignDraft) {
    const { axis, member } = chip.dataset;
    const entry = state.team.assignDraft[axis];
    if (entry.main === member) return; // 主攻不靠点名字设置
    entry.sub = entry.sub.includes(member)
      ? entry.sub.filter((h) => h !== member)
      : [...entry.sub, member];
    state.team.assignDirty = true;
    renderTeam();
    return;
  }
  if (event.target.closest('#team-assign-save')) saveAssignment();
  if (event.target.closest('#team-assign-cancel')) {
    state.team.assignDraft = null;
    state.team.assignDirty = false;
    renderTeam();
  }
});

// ---------- 拼好题：一场 CF + 一场 AtCoder ----------
// 「cf + atc 题数就跟区域赛差不多了，组合一下难度还有起伏」——挑场规则在服务端
// （buildMashup）：只挑没打过的、从最近 60 场里随机，太久远的不碰。
let mashupData = null;

function mashupParams() {
  const params = new URLSearchParams({
    cf: $('mashup-cf')?.value || 'any',
    at: $('mashup-at')?.value || 'any',
    months: $('mashup-months')?.value || '18',
  });
  if (state.handle) params.set('handle', state.handle);
  return params.toString();
}

async function rollMashup() {
  const button = $('mashup-roll');
  if (!button) return;
  button.disabled = true;
  button.textContent = '正在拼…';
  try {
    mashupData = await getJson(`/api/mashup?${mashupParams()}`);
    renderMashup();
    button.textContent = '换一套';
    $('mashup-copy').disabled = false;
    $('mashup-save').disabled = false;
  } catch (error) {
    $('mashup-result').innerHTML = `<p class="subtle">${escapeHtml(error.message)}</p>`;
    button.textContent = '拼一套';
  } finally {
    button.disabled = false;
  }
}

function renderMashup() {
  const data = mashupData;
  if (!data) return;
  const range = data.ratingRange ? `${data.ratingRange[0]} ~ ${data.ratingRange[1]}` : '难度待定';
  const notes = [];
  const notesEn = [];
  if (data.fellBack?.cf) {
    notes.push('Codeforces 那边你选的那类最近没有没打过的场，这轮换成了别的类别');
    notesEn.push('No unplayed Codeforces contests matched that category, so another category was used this round');
  }
  if (data.fellBack?.atcoder) {
    notes.push('AtCoder 同理，这轮换成了别的类别');
    notesEn.push('Likewise, AtCoder had none in that category, so another category was used this round');
  }

  $('mashup-summary').innerHTML =
    ui(
      `合计 <b>${data.total}</b> 题 · 难度 ${range} · 候选池：Codeforces ${data.pool.cf} 场、` +
        `AtCoder ${data.pool.atcoder} 场（最近 ${data.months} 个月里你还没打过的）。` +
        (notes.length ? `<br><span class="subtle">${notes.join('；')}。</span>` : ''),
      `<b>${data.total}</b> problems · Difficulty ${data.ratingRange ? range : 'TBD'} · Pool: Codeforces ${data.pool.cf} contests, ` +
        `AtCoder ${data.pool.atcoder} contests (not yet played in the last ${data.months} months).` +
        (notesEn.length ? `<br><span class="subtle">${notesEn.join('; ')}.</span>` : ''),
    );

  const contests = [data.cf, data.atcoder].filter(Boolean).map(contestCard).join('');
  const rows = data.problems
    .map(
      (problem) => `<div class="bank-row${problem.solved ? ' done' : ''}">
        <span class="record-code">${escapeHtml(problem.code)}</span>
        <span class="bank-name"><a href="${problem.url}" target="_blank" rel="noreferrer">${escapeHtml(problem.name)}</a></span>
        <span>${ratingBadge(problem.rating)}</span>
        <span class="problem-tags">${escapeHtml(problem.contestName ?? '')}</span>
        <span class="bank-state">${problem.solved ? '已通过' : ''}</span>
      </div>`,
    )
    .join('');

  $('mashup-result').innerHTML = `
    ${contests}
    <h3 class="settings-title">这一套（按难度从小到大）</h3>
    <div class="record-list">${rows}</div>`;
}

/** 复制成 Markdown：贴群里、记笔记、丢给队友都能用。 */
function mashupAsMarkdown() {
  return [
    `## 拼好题 · ${mashupData.total} 题（难度 ${mashupData.ratingRange?.join(' ~ ') ?? '待定'}）`,
    [mashupData.cf, mashupData.atcoder]
      .filter(Boolean)
      .map((contest) => `- ${contest.name}（${contest.problems.length} 题）`)
      .join('\n'),
    '',
    ...mashupData.problems.map(
      (problem, i) =>
        `${i + 1}. ${problem.code} ${problem.name}${problem.rating ? ` · ${problem.rating}` : ''} — ${problem.url}`,
    ),
  ].join('\n');
}

/** 存成题单：直接进「我的题单」，不用先复制再粘贴。 */
async function saveMashupAsList() {
  if (!mashupData) return;
  const name = `拼好题 · ${mashupData.cf?.kind ?? 'CF'} + ${mashupData.atcoder?.kind ?? 'ATC'} · ${mashupData.total} 题`;
  const button = $('mashup-save');
  button.disabled = true;
  try {
    const result = await postJson('/api/lists', { name, text: mashupAsMarkdown() });
    toast(`已存进「我的题单」：${result.matched} 道题`);
    // 题单页下次打开时重新拉一遍
    listState.all = result.lists ?? [];
    listState.currentId = result.id ?? null;
  } catch (error) {
    toast(`存题单失败：${error.message}`, { error: true });
  } finally {
    button.disabled = false;
  }
}

async function copyMashup() {
  if (!mashupData) return;
  const text = mashupAsMarkdown();
  try {
    await navigator.clipboard.writeText(text);
    toast(`已复制这一套（${mashupData.total} 题）。`);
  } catch {
    toast('浏览器不让复制，手动选一下吧。', { error: true });
  }
}

$('mashup-roll')?.addEventListener('click', rollMashup);
$('mashup-copy')?.addEventListener('click', copyMashup);
$('mashup-save')?.addEventListener('click', saveMashupAsList);

// ---------- 历年比赛：一场一行，题目按难度上色 ----------
// 照着 cftracker 的 contests 页做的：按比赛看题，而不是按题看题。
// 数据是本地题库按 contest_id 分组的，所以只列「题库里已经有题」的比赛。
const contestState = { page: 1, perPage: 30, total: 0, loaded: false };

function contestQuery(extra = {}) {
  const params = new URLSearchParams();
  if (state.handle) params.set('handle', state.handle);
  // 下拉还没填好时 value 是空串，当成「全部」处理，不然第一屏会查出 0 场
  const kind = $('contests-kind')?.value || 'all';
  if (kind !== 'all') params.set('kind', kind);
  const contestFilter = $('contests-state')?.value || 'all';
  if (contestFilter !== 'all') params.set('state', contestFilter);
  params.set('sort', $('contests-sort')?.value || 'newest');
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return params.toString();
}

/** 分类下拉：选项和数量都来自服务端统计，免得前后端各写一份。 */
function fillContestKinds(kinds) {
  const select = $('contests-kind');
  if (!select) return;
  const current = select.value || 'all';
  const order = ['Div. 1', 'Div. 2', 'Div. 3', 'Div. 4', 'Div. 1+2', 'Educational', 'Global Round', 'Codeforces Round', 'ABC', 'ARC', 'AGC', '其他'];
  const names = Object.keys(kinds).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  select.innerHTML =
    `<option value="all">全部分类（${Object.values(kinds).reduce((sum, n) => sum + n, 0)}）</option>` +
    names.map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}（${kinds[name]}）</option>`).join('');
  select.value = current;
}

/**
 * 一道题一块。
 *
 * 做过的和没做过的必须一眼分开——之前只是给做过的压暗，整页都是彩色小块，
 * 扫起来很累。现在用两种形态区分：
 *   没做过 = 实心难度色 + 难度数字（要做的题才显眼）
 *   做过   = 空心描边 + ✓ + 灰字，连难度数字都不显示（鼠标停上去还能看到）
 */
function problemChip(problem) {
  const rated = problem.rating != null;
  const title = `${problem.code} · ${problem.name}${rated ? ` · ${problem.rating}` : ''}`;
  if (problem.solved) {
    return `<a class="p-chip solved${rated ? '' : ' unrated'}" href="${problem.url}"
      target="_blank" rel="noreferrer" title="${escapeHtml(title)}">✓ ${escapeHtml(problem.code)}</a>`;
  }
  const style = rated ? ` style="background:${ratingColor(problem.rating)}"` : '';
  return `<a class="p-chip${rated ? '' : ' unrated'}"${style} href="${problem.url}"
    target="_blank" rel="noreferrer" title="${escapeHtml(title)}">${escapeHtml(problem.code)}${
    rated ? `<b>${problem.rating}</b>` : ''
  }</a>`;
}

function contestCard(contest) {
  const date = contest.startTime
    ? new Date(contest.startTime * 1000).toLocaleDateString('sv-SE')
    : '时间未知';
  // 整场状态：一场没动过、做了一部分、全做完——卡片外观和进度文字都跟着变，
  // 这样不用一行行看色块就知道哪场值得打
  const state =
    contest.solvedCount === 0 ? 'fresh' : contest.solvedCount >= contest.problems.length ? 'done' : 'partial';
  const progress =
    state === 'fresh'
      ? '还没动过'
      : state === 'done'
        ? `已打完 ${contest.problems.length} 题`
        : `做过 ${contest.solvedCount}/${contest.problems.length}`;
  return `<div class="contest-card ${state}">
    <div class="contest-card-head">
      <span class="contest-card-date">${date}</span>
      <a class="contest-card-name" href="${contest.url}" target="_blank" rel="noreferrer">${escapeHtml(contest.name)}</a>
      <span class="contest-card-kind">${escapeHtml(contest.kind)}</span>
      <span class="contest-card-progress">${progress}</span>
    </div>
    <div class="chip-row">${contest.problems.map(problemChip).join('')}</div>
  </div>`;
}

async function loadContests({ keepPage = false } = {}) {
  if (!keepPage) contestState.page = 1;
  try {
    const data = await getJson(`/api/contests?${contestQuery({ page: contestState.page, perPage: contestState.perPage })}`);
    contestState.total = data.total ?? 0;
    contestState.loaded = true;
    fillContestKinds(data.kinds ?? {});
    const pages = Math.max(1, Math.ceil(contestState.total / contestState.perPage));
    $('contests-summary').textContent = contestState.total
      ? `共 ${contestState.total} 场有题目的比赛，第 ${contestState.page} / ${pages} 页。点题目块去原站做题，做过的是暗的。`
      : '没有符合条件的比赛，换个分类或状态试试。';
    $('contests-page').textContent = `${contestState.page} / ${pages}`;
    $('contests-prev').disabled = contestState.page <= 1;
    $('contests-next').disabled = contestState.page >= pages;
    $('contests-list').innerHTML = (data.items ?? []).map(contestCard).join('');
    markViewReady('panel-contests');
  } catch (error) {
    $('contests-summary').textContent = `比赛列表读取失败：${error.message}`;
  }
}

/** 随机一场：cftracker 那个 random，默认只挑还有题没做出来的。 */
async function pickRandomContest() {
  const button = $('contests-random');
  button.disabled = true;
  try {
    const data = await getJson(`/api/contests/random?${contestQuery()}`);
    $('contests-random-card').innerHTML = `
      <div class="running-card">
        ${contestCard(data.contest)}
        <p class="subtle" style="margin:8px 0 0">在 ${data.matched} 场还有题没做的比赛里随机挑的。</p>
      </div>`;
  } catch (error) {
    $('contests-random-card').innerHTML = `<p class="subtle">${escapeHtml(error.message)}</p>`;
  } finally {
    button.disabled = false;
  }
}

for (const id of ['contests-kind', 'contests-state', 'contests-sort']) {
  $(id)?.addEventListener('change', () => loadContests());
}
$('contests-random')?.addEventListener('click', pickRandomContest);
$('contests-prev')?.addEventListener('click', () => {
  if (contestState.page > 1) {
    contestState.page -= 1;
    loadContests({ keepPage: true });
  }
});
$('contests-next')?.addEventListener('click', () => {
  contestState.page += 1;
  loadContests({ keepPage: true });
});

// ---------- 题库：筛选 + 分页 + 随机挑一道 ----------
// 数据全在本地题库里（CF / AtCoder / 抓过的洛谷题），所以这一页不联网也能翻。
// 做成服务端筛选：一万六千道题在浏览器里全量渲染没意义，按条件取一页更省事。
const bankState = {
  page: 1,
  perPage: 50,
  total: 0,
  loaded: false,
  items: [],
};

/** 标签下拉：用和题单同一套中文名（TAG_ZH），排好序再填进去。 */
function fillBankTags() {
  const select = $('problems-tag');
  if (!select || select.options.length) return;
  const options = Object.entries(TAG_ZH)
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, intlLocale));
  select.innerHTML =
    '<option value="">全部标签</option>' +
    options
      .map((item) => `<option value="${item.value}">${escapeHtml(item.label)}</option>`)
      .join('');
}

/** 把界面上的筛选条件拼成查询串。 */
function bankQuery(extra = {}) {
  const params = new URLSearchParams();
  if (state.handle) params.set('handle', state.handle);
  const q = $('problems-q')?.value.trim();
  if (q) params.set('q', q);
  // 滑块拖到底＝不筛：默认视图保持「全部题目」，也把没难度的题一起带上
  const from = Number($('problems-from')?.value ?? 800);
  const to = Number($('problems-to')?.value ?? 3500);
  if (from > RATING_MIN) params.set('from', String(from));
  if (to < RATING_MAX) params.set('to', String(to));
  const tag = $('problems-tag')?.value;
  if (tag) params.set('tags', tag);
  const platform = $('problems-platform')?.value || 'all';
  if (platform !== 'all') params.set('platform', platform);
  // 注意别把这个变量叫 state：外层那个 state 在同一个函数里会被它遮住，直接 TDZ 报错
  const progressFilter = $('problems-state')?.value || 'all';
  if (progressFilter !== 'all') params.set('state', progressFilter);
  params.set('sort', $('problems-sort')?.value || 'rating');
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return params.toString();
}

/** 难度滑块的上下限，和题库里的分值范围对齐。 */
const RATING_MIN = 800;
const RATING_MAX = 3500;

/** 两个滑块叠在一起用：互相不让越界，并画出中间那段。 */
function syncRatingRange() {
  const fromEl = $('problems-from');
  const toEl = $('problems-to');
  if (!fromEl || !toEl) return;
  let from = Number(fromEl.value);
  let to = Number(toEl.value);
  if (from > to) {
    // 谁在拖就让谁说了算：拖下限超过上限时，把上限顶上去
    if (document.activeElement === fromEl) {
      to = from;
      toEl.value = String(to);
    } else {
      from = to;
      fromEl.value = String(from);
    }
  }
  const span = RATING_MAX - RATING_MIN;
  const track = $('problems-track');
  if (track) {
    track.style.left = `${((from - RATING_MIN) / span) * 100}%`;
    track.style.width = `${((to - from) / span) * 100}%`;
  }
  $('problems-range-text').textContent = `${from} ~ ${to}`;
}

async function loadProblems({ keepPage = false } = {}) {
  fillBankTags();
  if (!keepPage) bankState.page = 1;
  try {
    const data = await getJson(`/api/problems?${bankQuery({ page: bankState.page, perPage: bankState.perPage })}`);
    bankState.items = data.items ?? [];
    bankState.total = data.total ?? 0;
    bankState.loaded = true;
    renderProblems();
    markViewReady('panel-problems');
  } catch (error) {
    $('problems-summary').textContent = `题库读取失败：${error.message}`;
  }
}

function renderProblems() {
  const items = bankState.items;
  const pages = Math.max(1, Math.ceil(bankState.total / bankState.perPage));
  $('problems-summary').textContent = bankState.total
    ? `一共 ${bankState.total} 道符合条件的题，第 ${bankState.page} / ${pages} 页。点题名去原站做题。`
    : '没有符合条件的题，把条件放宽一点试试。';
  $('problems-page').textContent = `${bankState.page} / ${pages}`;
  $('problems-prev').disabled = bankState.page <= 1;
  $('problems-next').disabled = bankState.page >= pages;

  $('problems-list').innerHTML = items
    .map(
      (item) => `<div class="bank-row${item.solved ? ' done' : ''}">
        <span class="record-code">${escapeHtml(item.code)}</span>
        <span class="bank-name">
          <a href="${item.url}" target="_blank" rel="noreferrer">${escapeHtml(item.name)}</a>${platformBadge(item)}
        </span>
        <span>${ratingBadge(item.rating)}</span>
        <span class="problem-tags">${tagSpans(item.tags, 2)}</span>
        <span class="bank-state">${
          item.solved ? '已通过' : item.attempts ? `试过 ${item.attempts} 次` : `${item.solvedCount ?? 0} 人过`
        }</span>
      </div>`,
    )
    .join('');
}

/** 随机一道：同一套筛选条件，在服务端随机取，命中多少一并告诉用户。 */
function renderRandomCard(data, note) {
  const problem = data.problem;
  $('problems-random-card').innerHTML = `
    <div class="running-card pick-card">
      <div class="pick-row">
        <span class="record-code">${escapeHtml(problem.code)}</span>
        <span class="bank-name">
          <a href="${problem.url}" target="_blank" rel="noreferrer">${escapeHtml(problem.name)}</a>
          ${platformBadge(problem)}
        </span>
        <span>${ratingBadge(problem.rating)}</span>
        <span class="problem-tags">${tagSpans(problem.tags, 3)}</span>
      </div>
      <p class="subtle" style="margin:8px 0 0">${escapeHtml(note)}</p>
    </div>`;
}

async function pickRandomProblem() {
  const button = $('problems-random');
  button.disabled = true;
  try {
    const data = await getJson(`/api/problems/random?${bankQuery()}`);
    renderRandomCard(
      data,
      `在 ${data.matched} 道符合条件的题里随机挑的${data.problem.solved ? '（这题你做过）' : ''}。`,
    );
  } catch (error) {
    $('problems-random-card').innerHTML = `<p class="subtle">${escapeHtml(error.message)}</p>`;
  } finally {
    button.disabled = false;
  }
}

/**
 * 「按我的水平推荐」：拿当前 rating 往上抬一点（-100 ~ +300）当区间，只挑没做过的。
 * 手拖的难度区间在这个按钮上不生效——它就是「我不想自己挑区间」时的入口。
 */
async function recommendProblem() {
  const base = state.rating ?? 1200;
  const from = Math.max(RATING_MIN, base - 100);
  const to = Math.min(RATING_MAX, base + 300);
  const params = new URLSearchParams(bankQuery());
  params.set('from', String(from));
  params.set('to', String(to));
  params.set('state', 'todo');
  const button = $('problems-recommend');
  button.disabled = true;
  try {
    const data = await getJson(`/api/problems/random?${params.toString()}`);
    renderRandomCard(
      data,
      `按你现在的水平（${state.rating ?? '未知'}）挑的：${from}~${to} 分、还没做过的题，一共 ${data.matched} 道候选。`,
    );
  } catch (error) {
    $('problems-random-card').innerHTML = `<p class="subtle">${escapeHtml(error.message)}</p>`;
  } finally {
    button.disabled = false;
  }
}

for (const id of ['problems-tag', 'problems-platform', 'problems-sort', 'problems-state']) {
  $(id)?.addEventListener('change', () => loadProblems());
}
$( 'problems-q')?.addEventListener('change', () => loadProblems());
for (const id of ['problems-from', 'problems-to']) {
  $(id)?.addEventListener('input', syncRatingRange);
  $(id)?.addEventListener('change', () => loadProblems());
}
$('problems-q')?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') loadProblems();
});
$('problems-random')?.addEventListener('click', pickRandomProblem);
$('problems-recommend')?.addEventListener('click', recommendProblem);
// 难度滑块：先画一次，否则进页面时中间那段是空的
syncRatingRange();
$('problems-prev')?.addEventListener('click', () => {
  if (bankState.page > 1) {
    bankState.page -= 1;
    loadProblems({ keepPage: true });
  }
});
$('problems-next')?.addEventListener('click', () => {
  bankState.page += 1;
  loadProblems({ keepPage: true });
});

async function blockProblem(problem) {
  if (!state.handle) return;
  setStatus('正在屏蔽这道题', { busy: true });
  try {
    await postJson('/api/blocked', {
      handle: state.handle,
      contestId: problem.contestId,
      index: problem.index,
      name: problem.name,
      rating: problem.rating,
    });
    await loadBlocked();
    await generatePlan(false, { scroll: false });
    setStatus('已屏蔽，这道题不会再出现');
  } catch (error) {
    setStatus('屏蔽失败');
    showHint(error.message, true);
  }
}

$('plan-stages').addEventListener('click', (event) => {
  // 换一道 / 还原，两个按钮都在同一张表里
  const swap = event.target.closest('[data-swap-key]');
  if (swap) {
    swapProblem(swap.dataset.swapKey);
    return;
  }
  const undo = event.target.closest('[data-swap-undo]');
  if (undo) {
    undoSwap(undo.dataset.swapUndo);
    return;
  }
  const defer = event.target.closest('[data-defer-key]');
  if (defer) {
    setDeferred(defer.dataset.deferKey, true);
    return;
  }
  const undefer = event.target.closest('[data-defer-undo]');
  if (undefer) {
    setDeferred(undefer.dataset.deferUndo, false);
    return;
  }
  const button = event.target.closest('[data-block-key]');
  if (!button) return;
  blockProblem({
    contestId: Number(button.dataset.blockContest),
    index: button.dataset.blockIndex,
    name: button.dataset.blockName,
    rating: button.dataset.blockRating ? Number(button.dataset.blockRating) : null,
  });
});

// ---------- 换一道题 ----------
// 计划里每道题右边有个「换一道」：同方向、难度最接近、你还没做过、也不在现有计划里。
// 换过之后记在后台（plan_swaps），重新生成计划时也会换回去，不会被冲掉。

/** 把某一行换成新题，然后重画计划表和日程。 */
function applySwap(fromKey, nextProblem) {
  if (!state.planData || !nextProblem) return;
  for (const stage of state.planData.stageList) {
    const at = stage.problems.findIndex((problem) => `${problem.contestId}-${problem.index}` === fromKey);
    if (at >= 0) {
      stage.problems[at] = nextProblem;
      break;
    }
  }
  state.planProblems = state.planData.stageList.flatMap((stage) =>
    stage.problems.map((problem) => ({ ...problem, stage: stage.index })),
  );
  renderPlan(state.planData);
  rebuildSchedule();
}

async function swapProblem(key) {
  if (!state.handle) return;
  const dash = key.indexOf('-');
  const contestId = Number(key.slice(0, dash));
  const index = key.slice(dash + 1);
  setStatus('正在挑一道替换的题…', { busy: true });
  try {
    const data = await postJson('/api/plan/replace', {
      handle: state.handle,
      target: state.target,
      contestId,
      index,
      // 现成计划里已有的题不能重复出现，交给后端排掉
      exclude: state.planProblems.map((problem) => `${problem.contestId}-${problem.index}`),
    });
    applySwap(data.fromKey, data.problem);
    // AtCoder 的 contestId 是内部编号（3000024 这种），提示里要用界面上的题号
    setStatus(`已换成 ${data.problem.code ?? `${data.problem.contestId}${data.problem.index}`}`);
    // 同一道题反复换的话，直接建议屏蔽——一直换说明它不适合你
    if (data.hint) showHint(data.hint, false);
  } catch (error) {
    setStatus('没有换成功');
    showHint(error.message, true);
  }
}

async function undoSwap(fromKey) {
  if (!state.handle) return;
  try {
    await postJson('/api/plan/swap/clear', {
      handle: state.handle,
      target: state.target,
      fromKey,
    });
    await generatePlan(false, { scroll: false });
    setStatus('已换回系统推荐的题');
  } catch (error) {
    setStatus('还原失败');
    showHint(error.message, true);
  }
}

/**
 * 放到本阶段最后 / 取消。
 *
 * 顺序在服务端重排（不是前端假装的），所以日程会跟着变——这正是用户要的效果：
 * 今天不想做的那道，推到这一阶段后面去。
 */
async function setDeferred(key, deferred) {
  if (!state.handle) return;
  try {
    await postJson('/api/plan/defer', {
      handle: state.handle,
      target: state.target,
      key,
      deferred,
    });
    await generatePlan(false, { scroll: false });
    setStatus(deferred ? '已放到本阶段最后' : '已取消「放到最后」');
  } catch (error) {
    setStatus('操作失败');
    showHint(error.message, true);
  }
}

$('blocked-list').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-unblock-contest]');
  if (!button || !state.handle) return;
  try {
    await fetch('/api/blocked', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handle: state.handle,
        contestId: Number(button.dataset.unblockContest),
        index: button.dataset.unblockIndex,
      }),
    });
    await loadBlocked();
    await generatePlan(false, { scroll: false });
    setStatus('已恢复推荐');
  } catch {
    setStatus('恢复失败');
  }
});

$('load-btn').addEventListener('click', () => loadUser(false));
// 这个按钮是「重新挑一批题」，要绕开计划快照，不能只是刷新一下
$('plan-btn').addEventListener('click', () => generatePlan(true));

$('target-range').addEventListener('input', (event) => {
  $('target-input').value = event.target.value;
  state.target = Number(event.target.value);
});
$('target-input').addEventListener('input', (event) => {
  $('target-range').value = event.target.value;
});

function renderQuickPicks() {
  const picks = [800, 1200, 1400, 1600, 1900, 2100, 2400];
  $('quick-picks').innerHTML = picks
    .map((value) => `<span class="chip" data-target="${value}" style="border-color:${ratingColor(value)}55">${value}</span>`)
    .join('');
}

$('quick-picks').addEventListener('click', (event) => {
  const chip = event.target.closest('.chip');
  if (!chip) return;
  const value = Number(chip.dataset.target);
  $('target-input').value = value;
  $('target-range').value = value;
  state.target = value;
});

renderQuickPicks();

// ---------- 比赛日历 ----------

let countdownInterval = null;

// 「补一个方向」开关 + 赛程来源筛选的交互（都在这块统一绑一次）
// AI 题解配置：地址 / 模型 / 语言照常保存；Key 只在真的填了新值时才写，
// 留空表示「不改」，免得手一滑把已经存好的 Key 抹了。
$('ai-save')?.addEventListener('click', async () => {
  const patch = {
    aiBaseUrl: ($('ai-base-input')?.value ?? '').trim(),
    aiModel: ($('ai-model-input')?.value ?? '').trim(),
    aiLang: $('ai-lang-select')?.value === 'python' ? 'python' : 'cpp',
  };
  const key = ($('ai-key-input')?.value ?? '').trim();
  if (key) patch.aiApiKey = key;
  try {
    const data = await postJson('/api/settings', patch);
    state.ai = {
      baseUrl: data.settings.aiBaseUrl ?? null,
      model: data.settings.aiModel ?? null,
      lang: data.settings.aiLang === 'python' ? 'python' : 'cpp',
      keySet: Boolean(data.settings.aiKeySet),
      keyHint: data.settings.aiKeyHint ?? null,
    };
    if ($('ai-key-input')) $('ai-key-input').value = '';
    renderAiHint();
    toast('AI 配置已保存');
  } catch (error) {
    toast(`保存失败：${error.message}`, { error: true });
  }
});

$('extra-axis-toggle')?.addEventListener('change', () => {
  state.extraAxis = $('extra-axis-toggle').checked;
  saveSettings({ extraAxis: state.extraAxis });
  renderTodayCard();
});

$('calendar-filter')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-calendar-source]');
  if (!button || !state.calendarData) return;
  state.calendarSource = button.dataset.calendarSource;
  renderCalendar(state.calendarData);
});

async function loadCalendar() {
  markViewReady('panel-calendar');
  try {
    const query = state.handle ? `?handle=${encodeURIComponent(state.handle)}` : '';
    // 存一份原始数据：切来源筛选时直接重画，不用再请求一次
    state.calendarData = await getJson(`/api/calendar${query}`);
    renderCalendar(state.calendarData);
  } catch (error) {
    $('calendar-summary').textContent = `赛程加载失败：${error.message}`;
    $('calendar-list').innerHTML = '';
  }
}

// ---------- VP 查询 ----------
// 区域赛 VP 链接不好找：QOJ 收得全但站内没有按名字搜的入口，CF 的又散在正式赛和 gym 里。
// 服务端把 QOJ /contests 和 CF contest.list 爬好、按区域赛关键词筛一遍、缓存 24 小时，
// 这里只管按名字搜和给链接。

async function loadVp({ refresh = false } = {}) {
  if (state.vp.loading) return;
  state.vp.loading = true;
  state.vp.error = null;
  renderVp();
  try {
    const data = await getJson(`/api/vp/contests${refresh ? '?refresh=1' : ''}`);
    state.vp.items = data.items ?? [];
    state.vp.cached = Boolean(data.cached);
    state.vp.fetchedAt = data.fetchedAt;
    state.vp.errors = data.errors ?? {};
  } catch (error) {
    state.vp.error = error.message;
  } finally {
    state.vp.loading = false;
    renderVp();
  }
}

const VP_PLATFORM_LABELS = { qoj: 'QOJ', cf: 'CF' };

function renderVp() {
  const list = $('vp-list');
  if (!list) return;
  markViewReady('panel-vp');

  if (state.vp.loading && !state.vp.items) {
    list.innerHTML = '<p class="subtle">正在抓 QOJ 和 CF 的区域赛列表，第一次要几秒…</p>';
    $('vp-summary').textContent = '';
    return;
  }
  if (state.vp.error && !state.vp.items?.length) {
    list.innerHTML = `<p class="subtle">抓取失败：${escapeHtml(state.vp.error)}。点「刷新列表」重试。</p>`;
    $('vp-summary').textContent = '';
    return;
  }

  const query = state.vp.query.trim().toLowerCase();
  const items = (state.vp.items ?? []).filter(
    (item) => !query || item.name.toLowerCase().includes(query),
  );
  const updatedAt = state.vp.fetchedAt ? new Date(state.vp.fetchedAt).toLocaleString(intlLocale) : '';
  const when = state.vp.fetchedAt
    ? `，列表更新于 ${updatedAt}${state.vp.cached ? '（缓存）' : ''}`
    : '';
  const allQoj = (state.vp.items ?? []).filter((x) => x.platform === 'qoj').length;
  const allCf = (state.vp.items ?? []).length - allQoj;
  $('vp-summary').textContent = state.vp.items?.length
    ? ui(
        `共 ${state.vp.items.length} 场（QOJ ${allQoj} + CF ${allCf}），搜到 ${items.length} 场${when}。打 VP 前先把题目集开好：QOJ 进比赛页点题目，CF 直接开比赛链接。`,
        `Total: ${state.vp.items.length} contests (QOJ ${allQoj} + CF ${allCf}); ${items.length} match your search${
          state.vp.fetchedAt ? `, list updated ${updatedAt}${state.vp.cached ? ' (cached)' : ''}` : ''
        }. Before playing a VP, open the problem set: on QOJ enter the contest page and click the problems; on CF open the contest link directly.`,
      )
    : ui('没抓到任何比赛。', 'No contests were found.');

  if (state.vp.errors && Object.keys(state.vp.errors).length) {
    const bad = Object.entries(state.vp.errors)
      .map(([k, v]) => `${VP_PLATFORM_LABELS[k] ?? k}（${v}）`)
      .join('、');
    $('vp-summary').textContent += ` 有源没抓到：${bad}。`;
  }

  if (!items.length) {
    list.innerHTML = '<p class="subtle">没有匹配的比赛名。换个关键词试试，比如「Shenyang」「Invitational」。</p>';
    return;
  }

  list.innerHTML = items
    .map((item) => {
      const label = VP_PLATFORM_LABELS[item.platform] ?? item.platform;
      const time = item.time
        ? `${formatLocalDate(item.time)} ${formatLocalTime(item.time)}`
        : '<span class="subtle">时间未定（VP 库）</span>';
      return `<div class="contest-row">
        <div class="contest-when">${time}</div>
        <div class="contest-name">
          <span class="contest-source src-${item.platform}">${label}</span>
          <a href="${item.url}" target="_blank" rel="noreferrer">${escapeHtml(item.name)}</a>
        </div>
      </div>`;
    })
    .join('');
}

$('vp-search')?.addEventListener('input', (event) => {
  state.vp.query = event.target.value ?? '';
  renderVp();
});
$('vp-refresh')?.addEventListener('click', () => loadVp({ refresh: true }));

// ---------- 区域赛备赛 ----------
// 比赛清单和 AI 方案都存在服务端（按账号分），这里只管增删和渲染。
// 比赛日期是「备赛终点」：AI 按离哪场最近来分段，赛前一周减量。

async function loadPrep() {
  if (!state.handle) {
    state.prep.loaded = true;
    renderPrep();
    return;
  }
  try {
    const data = await getJson(`/api/prep?handle=${encodeURIComponent(state.handle)}`);
    state.prep.contests = data.contests ?? [];
    state.prep.plan = data.plan ?? null;
    state.prep.goal = PREP_GOAL_LABELS[data.goal] ? data.goal : 'silver';
    state.prep.aiKeySet = Boolean(data.aiKeySet);
    state.prep.error = null;
  } catch (error) {
    state.prep.error = error.message;
  } finally {
    state.prep.loaded = true;
    renderPrep();
  }
}

/** 离比赛还有几天（按日历天算，今天=0，昨天=-1）。 */
function prepDaysLeft(date) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${date}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target - start) / 86400000);
}

function prepCountdownText(days) {
  if (days == null) return '';
  if (days < 0) return '已结束';
  if (days === 0) return '就是今天';
  return `还有 ${days} 天`;
}

/**
 * 阶段题量文案。赛前减量常常只有 3-5 天，写「每周 10 题」会让人以为要练满一周，
 * 短阶段改成给总题量。老方案没有 days/total 字段，按起止日期现算。
 */
function prepPhaseDays(phase) {
  const stored = Number(phase.days);
  if (Number.isFinite(stored) && stored > 0) return stored;
  const start = Date.parse(`${phase.start}T00:00:00`);
  const end = Date.parse(`${phase.end}T00:00:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / 86400000) + 1;
}

function prepLoadText(phase) {
  const days = prepPhaseDays(phase);
  const weekly = Number(phase.weekly) || 0;
  const total = Number(phase.total) || (days && weekly ? Math.max(1, Math.round((weekly * days) / 7)) : 0);
  if (days > 0 && days < 7) return total ? `${days} 天 · 共 ${total} 题` : `${days} 天`;
  if (weekly) return days ? `${days} 天 · 每周 ${weekly} 题` : `每周 ${weekly} 题`;
  return days ? `${days} 天` : '';
}

async function savePrepContests(next) {
  const data = await postJson('/api/prep/contests', { handle: state.handle, contests: next });
  state.prep.contests = data.contests ?? next;
  state.prep.error = null;
  renderPrep();
}

function renderPrep() {
  const box = $('prep-contests');
  if (!box) return;
  markViewReady('panel-prep');

  const contests = state.prep.contests ?? [];
  const upcoming = contests.filter((item) => (prepDaysLeft(item.date) ?? -1) >= 0);
  const nearest = upcoming[0] ?? null;

  const goalBox = $('prep-goal');
  if (goalBox) {
    for (const btn of goalBox.querySelectorAll('[data-prep-goal]')) {
      btn.classList.toggle('on', btn.dataset.prepGoal === state.prep.goal);
      btn.disabled = state.prep.busy;
    }
  }

  if ($('prep-summary')) {
    if (!state.handle) {
      $('prep-summary').textContent = '先在上面填 Codeforces 用户名，比赛清单跟着账号走。';
    } else if (!contests.length) {
      $('prep-summary').textContent = '还没加比赛。加一场或多场区域赛，AI 会按日期排备赛计划。';
    } else {
      $('prep-summary').textContent = nearest
        ? `共 ${contests.length} 场，最近一场「${nearest.name}」${prepCountdownText(prepDaysLeft(nearest.date))}。`
        : `共 ${contests.length} 场，都已经结束了。`;
    }
  }

  if (!contests.length) {
    box.innerHTML = '<p class="subtle">还没有比赛。上面加一场，或者点「从 VP 列表挑」从抓到的区域赛里选。</p>';
  } else {
    box.innerHTML = contests
      .map((contest, index) => {
        const days = prepDaysLeft(contest.date);
        const past = days != null && days < 0;
        const soon = days != null && days >= 0 && days <= 7;
        const cls = past ? ' past' : soon ? ' soon' : '';
        return `<div class="prep-row${cls}">
          <div class="prep-row-main">
            <span class="prep-date">${escapeHtml(contest.date)}</span>
            <span class="prep-name">${escapeHtml(contest.name)}</span>
            ${contest.note ? `<span class="subtle">${escapeHtml(contest.note)}</span>` : ''}
          </div>
          <span class="prep-days${soon ? ' hot' : ''}">${prepCountdownText(days)}</span>
          <button type="button" class="btn prep-del" data-prep-remove="${index}" title="删掉这场">删</button>
        </div>`;
      })
      .join('');
  }

  // AI 按钮的可用状态和提示
  const button = $('prep-ai');
  const hint = $('prep-ai-hint');
  if (button && hint) {
    const blocked = !state.handle || state.prep.busy || !upcoming.length || !state.prep.aiKeySet;
    button.disabled = blocked;
    if (state.prep.busy) {
      hint.textContent = '模型正在排计划，一般半分钟以内…';
    } else if (!state.handle) {
      hint.textContent = '先填 Codeforces 用户名。';
    } else if (!upcoming.length) {
      hint.textContent = '先加至少一场未来的比赛。';
    } else if (!state.prep.aiKeySet) {
      hint.textContent = '还没配 AI Key：去「设置 → AI 题解」填一个，这里就能用同一份配置。';
    } else if (state.prep.error) {
      hint.textContent = state.prep.error;
      hint.classList.add('error');
    } else {
      hint.textContent = '用的是「设置 → AI 题解」里那份配置。';
      hint.classList.remove('error');
    }
  }

  renderPrepPlan();
}

function renderPrepPlan() {
  const box = $('prep-plan');
  if (!box) return;
  const plan = state.prep.plan;
  if (!plan || !Array.isArray(plan.phases) || !plan.phases.length) {
    box.innerHTML = '';
    return;
  }
  const when = plan.generatedAt
    ? new Date(plan.generatedAt).toLocaleString(intlLocale, { hour12: false })
    : '';
  const dates = (state.prep.contests ?? []).map((c) => c.date);
  const stale =
    Array.isArray(plan.contestDates) &&
    plan.contestDates.join(',') !== dates.filter((d) => (prepDaysLeft(d) ?? -1) >= 0).join(',');
  const firstWeekly = plan.phases[0]?.weekly ?? null;

  box.innerHTML = `
    <div class="prep-plan-head">
      <h3>AI 备赛方案</h3>
      ${plan.goal && PREP_GOAL_LABELS[plan.goal] ? `<span class="prep-goal-tag">目标 ${PREP_GOAL_LABELS[plan.goal]}</span>` : ''}
      <span class="subtle">${when ? `生成于 ${when}` : ''}${plan.model ? ` · ${escapeHtml(plan.model)}` : ''}</span>
      ${firstWeekly ? `<button type="button" class="btn" id="prep-apply-weekly" data-weekly="${firstWeekly}">按第一阶段设每周 ${firstWeekly} 题</button>` : ''}
    </div>
    ${plan.overview ? `<p class="prep-overview">${escapeHtml(plan.overview)}</p>` : ''}
    ${stale ? '<p class="hint error">比赛日期改过了，这份方案还是按旧日期排的，重新点一次「AI 定制训练计划」更准。</p>' : ''}
    <div class="prep-phases">
      ${plan.phases
        .map(
          (phase, index) => `<div class="prep-phase">
            <div class="prep-phase-top">
              <span class="prep-phase-no">${index + 1}</span>
              <b>${escapeHtml(phase.name)}</b>
              <span class="prep-phase-when">${escapeHtml(phase.start)} → ${escapeHtml(phase.end)}</span>
              <span class="prep-weekly">${escapeHtml(prepLoadText(phase))}</span>
            </div>
            ${phase.target ? `<div class="prep-target">目标：${escapeHtml(phase.target)}</div>` : ''}
            ${
              phase.focus?.length
                ? `<div class="prep-focus">${phase.focus
                    .map((tag) => `<span class="prep-chip">${escapeHtml(tag)}</span>`)
                    .join('')}</div>`
                : ''
            }
            ${
              phase.team
                ? /^单人/.test(phase.team)
                  ? '<div class="prep-team solo">单人训练（这个阶段没有团队合练）</div>'
                  : `<div class="prep-team">合练：${escapeHtml(phase.team)}</div>`
                : ''
            }
            ${phase.note ? `<div class="prep-note">${escapeHtml(phase.note)}</div>` : ''}
          </div>`,
        )
        .join('')}
    </div>
    ${
      plan.contestTips?.length
        ? `<div class="prep-tips"><b>赛前清单</b><ul>${plan.contestTips
            .map((tip) => `<li>${escapeHtml(tip)}</li>`)
            .join('')}</ul></div>`
        : ''
    }
    ${
      plan.risks?.length
        ? `<div class="prep-tips"><b>风险提示</b><ul>${plan.risks
            .map((tip) => `<li>${escapeHtml(tip)}</li>`)
            .join('')}</ul></div>`
        : ''
    }`;
}

$('prep-add')?.addEventListener('click', async () => {
  const name = $('prep-name').value.trim();
  const date = $('prep-date').value;
  if (!name) return showHint('比赛名填一下，比如「ICPC 2026 上海站」。', true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return showHint('日期选一下。', true);
  try {
    await savePrepContests([...(state.prep.contests ?? []), { name, date }]);
    $('prep-name').value = '';
    $('prep-date').value = '';
    $('prep-pick-wrap')?.classList.add('hidden');
  } catch (error) {
    showHint(`保存失败：${error.message}`, true);
  }
});

$('prep-contests')?.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-prep-remove]');
  if (!button) return;
  const index = Number(button.dataset.prepRemove);
  const next = [...(state.prep.contests ?? [])];
  next.splice(index, 1);
  try {
    await savePrepContests(next);
  } catch (error) {
    showHint(`删除失败：${error.message}`, true);
  }
});

$('prep-import')?.addEventListener('click', async () => {
  const wrap = $('prep-pick-wrap');
  if (!wrap) return;
  if (!state.vp.items?.length) await loadVp();
  const items = (state.vp.items ?? [])
    .filter((item) => item.time && item.time >= Date.now() - 86400000)
    .sort((a, b) => a.time - b.time)
    .slice(0, 200);
  if (!items.length) {
    return showHint('VP 列表里没抓到未来的比赛（QOJ 的 VP 库多半没有日期），手填吧。', true);
  }
  const pick = $('prep-pick');
  pick.innerHTML =
    '<option value="">从最近的区域赛里选一场…</option>' +
    items
      .map((item, index) => `<option value="${index}">${formatLocalDate(item.time)} ${escapeHtml(item.name)}</option>`)
      .join('');
  state.prep.pickItems = items;
  wrap.classList.remove('hidden');
});

$('prep-pick')?.addEventListener('change', (event) => {
  const item = state.prep.pickItems?.[Number(event.target.value)];
  if (!item) return;
  $('prep-name').value = item.name;
  $('prep-date').value = dateKey(new Date(item.time));
  if (item.url) state.prep.pickUrl = item.url;
});

$('prep-ai')?.addEventListener('click', async () => {
  if (!state.handle || state.prep.busy) return;
  state.prep.busy = true;
  state.prep.error = null;
  renderPrep();
  try {
    const data = await postJson('/api/prep/plan', { handle: state.handle, goal: state.prep.goal });
    state.prep.plan = data.plan ?? null;
  } catch (error) {
    state.prep.error = error.message;
  } finally {
    state.prep.busy = false;
    renderPrep();
  }
});

$('prep-goal')?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-prep-goal]');
  if (!button || state.prep.busy) return;
  state.prep.goal = button.dataset.prepGoal;
  renderPrep();
});

$('prep-plan')?.addEventListener('click', async (event) => {
  const button = event.target.closest('#prep-apply-weekly');
  if (!button) return;
  const weekly = Number(button.dataset.weekly);
  if (!Number.isFinite(weekly) || weekly <= 0) return;
  try {
    await postJson('/api/settings', { handle: state.handle, weekly });
    state.weekly = weekly;
    button.textContent = `已设为每周 ${weekly} 题`;
    button.disabled = true;
    showHint('每周题量已改。去「训练计划」点一次「重新生成计划」，题单会按新题量重排。');
  } catch (error) {
    showHint(`设置失败：${error.message}`, true);
  }
});

// 赛程来源的中文名（筛选按钮和每行左边那个小标都用它）
const SOURCE_LABELS = { cf: 'Codeforces', luogu: '洛谷', atcoder: 'AtCoder', nowcoder: '牛客', leetcode: '力扣' };

function renderCalendar(data) {
  // 来源筛选：默认全看，点一下只看某一家
  const source = state.calendarSource ?? 'all';
  const visible = (data.upcoming ?? []).filter(
    (contest) => source === 'all' || (contest.source ?? 'cf') === source,
  );
  const bySource = { cf: 0, luogu: 0, atcoder: 0, nowcoder: 0, leetcode: 0 };
  for (const contest of data.upcoming ?? []) {
    bySource[contest.source ?? 'cf'] = (bySource[contest.source ?? 'cf'] ?? 0) + 1;
  }

  $('calendar-summary').textContent = data.upcoming?.length
    ? `未来 ${data.days} 天有 ${data.upcoming.length} 场：Codeforces ${bySource.cf} 场 · 洛谷 ${bySource.luogu} 场 · AtCoder ${bySource.atcoder} 场 · 牛客 ${bySource.nowcoder} 场 · 力扣 ${bySource.leetcode} 场（时间已换算成本机时区）。`
    : `未来 ${data.days} 天还没有已公布的比赛。各平台一般提前几天放出赛程，过阵子再看看。`;

  $('calendar-filter').innerHTML = [
    ['all', `全部 ${data.upcoming?.length ?? 0}`],
    ['cf', `Codeforces ${bySource.cf}`],
    ['luogu', `洛谷 ${bySource.luogu}`],
    ['atcoder', `AtCoder ${bySource.atcoder}`],
    ['nowcoder', `牛客 ${bySource.nowcoder}`],
    ['leetcode', `力扣 ${bySource.leetcode}`],
  ]
    .map(
      ([value, label]) =>
        `<button type="button" class="btn${source === value ? ' active' : ''}" data-calendar-source="${value}">${label}</button>`,
    )
    .join('');

  $('calendar-list').innerHTML = visible.length
    ? visible
        .map((contest) => {
          const fit = contest.fit;
          const label = SOURCE_LABELS[contest.source ?? 'cf'] ?? '';
          return `
            <div class="contest-row">
              <div class="contest-when">
                <strong>${formatLocalDate(contest.startTime)}</strong>
                ${formatLocalTime(contest.startTime)} · ${(contest.durationSeconds / 3600).toFixed(1)} 小时
              </div>
              <div class="contest-name">
                <span class="contest-source src-${contest.source ?? 'cf'}">${label}</span>
                <a href="${contest.url}" target="_blank" rel="noreferrer">${escapeHtml(contest.name)}</a>
                <div class="contest-meta">${escapeHtml(contest.division ?? '')}</div>
              </div>
              <div class="contest-tail">
                ${fit ? `<span class="fit-badge fit-${fit.tone}">${fit.label}</span>` : ''}
                <div class="countdown" data-start="${contest.startTime}" data-duration="${contest.durationSeconds}">
                  ${countdownText(contest.startTime, contest.durationSeconds)}
                </div>
              </div>
            </div>`;
        })
        .join('')
    : '<p class="subtle">暂无赛程。</p>';

  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(() => {
    document.querySelectorAll('.countdown').forEach((element) => {
      element.textContent = countdownText(
        Number(element.dataset.start),
        Number(element.dataset.duration),
      );
    });
  }, 30000);

  // 总览页右栏那三场也顺手刷新
  renderRailContests();
}

// ---------- 虚拟参赛 ----------

let timerInterval = null;

async function loadVirtual({ reviewId = 0 } = {}) {
  if (!state.handle) return;
  try {
    const suffix = reviewId ? `&reviewId=${reviewId}` : '';
    const data = await getJson(
      `/api/virtual?handle=${encodeURIComponent(state.handle)}&target=${state.target}${suffix}`,
    );
    renderVirtual(data);
  } catch (error) {
    markViewReady('panel-virtual');
    $('virtual-summary').textContent = `虚拟参赛加载失败：${error.message}`;
  }
}

function renderVirtual(data) {
  state.virtual = data;
  const running = data.running ?? null;
  markViewReady('panel-virtual');

  $('virtual-summary').textContent = running
    ? '虚拟赛进行中。做完一题就去 Codeforces 提交，提交记录会自动同步回来做复盘。'
    : `按你的目标 ${data.target} 分和薄弱专题，从已结束的比赛里挑出这些场次。`;

  $('virtual-running').innerHTML = running ? renderRunning(running) : '';
  $('virtual-recommend').innerHTML = running ? '' : renderRecommendations(data.recommendations);
  $('virtual-review').innerHTML = !running && data.review ? renderReview(data.review) : '';
  $('virtual-history').innerHTML = renderHistory(data.history);

  startTimerBar(running);
}

function renderRunning(running) {
  const { session, contest, problems } = running;
  const total = session.durationSeconds;
  const elapsed = Math.max(0, Math.min(total, (Date.now() - session.startedAt) / 1000));

  const rows = problems
    .map(
      (problem) => `
        <tr>
          <td class="problem-code">${problemCodeText(problem)}</td>
          <td><a class="problem-name" href="${problem.url}" target="_blank" rel="noreferrer">${problem.name}</a>
              <div class="problem-tags">${tagSpans(problem.tags, 3)}</div></td>
          <td style="width:70px">${ratingBadge(problem.rating)}</td>
          <td style="width:90px" class="problem-tags">${problem.solvedCount} 人过</td>
        </tr>`,
    )
    .join('');

  return `
    <div class="running-card">
      <div class="running-head">
        <div>
          <div class="stage-title">
            ${contest ? `<a class="problem-name" href="${contest.url}" target="_blank" rel="noreferrer">${contest.name}</a>` : '虚拟赛'}
          </div>
          <div class="stage-meta">${contest?.division ?? ''} · ${problems.length} 题 · 限时 ${(total / 3600).toFixed(1)} 小时</div>
        </div>
        <div class="running-clock" id="running-clock">${formatClock(running.remainingSeconds)}</div>
      </div>
      <div class="progress"><span id="running-progress" style="width:${Math.round((elapsed / total) * 100)}%"></span></div>
      <table class="problem-table">${rows}</table>
      <div class="reco-actions" style="margin-top:16px">
        <button class="btn" id="finish-btn">提前结束并复盘</button>
      </div>
    </div>`;
}

function renderRecommendations(list) {
  if (!list?.length) {
    return '<p class="subtle">暂时没有合适的场次。可能是目标区间里合适的比赛都打过了，调整一下目标 rating 再试。</p>';
  }
  return `
    <div class="stage-meta" style="margin-bottom:10px">推荐场次</div>
    <div class="recommend-grid">
      ${list
        .map(
          (contest) => `
        <div class="reco-card">
          <div class="reco-title">
            <a href="${contest.url}" target="_blank" rel="noreferrer">${contest.name}</a>
          </div>
          <div class="reco-facts">
            <span class="tag-pill">${contest.division}</span>
            <span class="tag-pill">${contest.problemCount} 题</span>
            <span class="tag-pill">难度 ${contest.minRating}~${contest.maxRating}</span>
            <span class="tag-pill">${contest.unsolvedCount} 题没做过</span>
          </div>
          <ul class="reco-reasons">${contest.reasons.map((reason) => `<li>${reason}</li>`).join('')}</ul>
          <div class="reco-actions">
            <button class="btn primary" data-start-contest="${contest.contestId}">开始虚拟赛</button>
            <a class="btn" href="${contest.url}" target="_blank" rel="noreferrer">查看比赛</a>
          </div>
        </div>`,
        )
        .join('')}
    </div>`;
}

function renderReview(review) {
  const stats = [
    ['解出题目', `${review.solvedCount} / ${review.rows.length}`, `共提交 ${review.submissionCount} 次`],
    ['难度加权', review.weightedScore, review.hardestSolved ? `最难题 ${review.hardestSolved} 分` : '没有解出'],
    ['用时', formatSpan(review.usedSeconds), '最后一次提交'],
    [
      '卡住的题',
      `${review.attemptedCount} 题`,
      review.untouchedCount ? `另外 ${review.untouchedCount} 题没碰` : '全部尝试过',
    ],
  ];

  const rows = review.rows
    .map((row) => {
      const label =
        row.status === 'solved'
          ? `解出 · ${formatSpan(row.elapsedSeconds)}`
          : row.status === 'attempted'
            ? `失败 ${row.fails} 次`
            : '未尝试';
      return `
        <tr>
          <td style="width:96px">
            <span class="status-dot dot-${row.status}"></span><span class="problem-code">${row.contestId}${row.index}</span>
          </td>
          <td>
            <a class="problem-name" href="${row.url}" target="_blank" rel="noreferrer">${row.name}</a>
            <div class="problem-tags">${tagSpans(row.tags, 3)}</div>
          </td>
          <td style="width:70px">${ratingBadge(row.rating)}</td>
          <td style="width:120px" class="problem-tags">${label}</td>
        </tr>`;
    })
    .join('');

  return `
    <div class="panel-head sub">
      <h2>赛后复盘 · ${review.contestName}</h2>
      <p>${new Date(review.startedAt).toLocaleString(intlLocale)} 开始，限时 ${(review.durationSeconds / 3600).toFixed(1)} 小时</p>
    </div>
    <div class="review-grid">
      ${stats
        .map(
          ([label, value, note]) => `
        <div class="stat">
          <div class="stat-label">${label}</div>
          <div class="stat-value">${value}</div>
          <div class="stat-note">${note}</div>
        </div>`,
        )
        .join('')}
    </div>
    ${review.highlights.length ? `<ul class="notes">${review.highlights.map((line) => `<li>${line}</li>`).join('')}</ul>` : ''}
    <table class="problem-table" style="margin-top:16px">${rows}</table>`;
}

function renderHistory(history) {
  if (!history?.length) return '';
  return `
    <div class="panel-head sub">
      <h2>往次虚拟赛</h2>
      <p>进度和复盘都存在本地，随时可以回看。</p>
    </div>
    ${history
      .map(
        (session) => `
      <div class="history-row">
        <span>
          ${new Date(session.startedAt).toLocaleDateString(intlLocale)} · ${session.contestName}
          ${session.status === 'running' ? ' <span class="tag-pill">进行中</span>' : ''}
        </span>
        <span>
          <a class="problem-name" href="${session.url}" target="_blank" rel="noreferrer">比赛页</a>
          ${
            session.status === 'running'
              ? ''
              : `　<button class="btn" data-review="${session.id}" style="padding:4px 10px;font-size:12px">看复盘</button>`
          }
        </span>
      </div>`,
      )
      .join('')}`;
}

function startTimerBar(running) {
  const bar = $('timer-bar');
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  if (!running) {
    bar.classList.add('hidden');
    return;
  }

  const endsAt = running.session.startedAt + running.session.durationSeconds * 1000;
  const total = running.session.durationSeconds * 1000;
  $('timer-name').textContent = running.contest?.name ?? '虚拟赛';
  $('timer-link').href = running.contest?.url ?? 'https://codeforces.com';
  bar.classList.remove('hidden');

  const tick = () => {
    const remaining = Math.round((endsAt - Date.now()) / 1000);
    const text = remaining > 0 ? formatClock(remaining) : '时间到';

    $('timer-clock').textContent = text;
    $('timer-clock').classList.toggle('over', remaining <= 0);

    const panelClock = $('running-clock');
    if (panelClock) {
      panelClock.textContent = text;
      panelClock.classList.toggle('over', remaining <= 0);
    }
    const progress = $('running-progress');
    if (progress) {
      const used = Math.min(100, Math.max(0, ((total - remaining * 1000) / total) * 100));
      progress.style.width = `${used}%`;
    }
    if (remaining <= 0 && timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };

  tick();
  timerInterval = setInterval(tick, 1000);
}

async function startVirtual(contestId) {
  setStatus('正在开赛', { busy: true });
  try {
    await postJson('/api/virtual/start', { handle: state.handle, contestId });
    await loadVirtual();
    setStatus('虚拟赛进行中');
    $('panel-virtual').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    setStatus('开赛失败');
    showHint(error.message, true);
  }
}

async function finishVirtual() {
  setStatus('正在复盘', { busy: true });
  try {
    await postJson('/api/virtual/finish', { handle: state.handle });
    await loadVirtual();
    setStatus('复盘完成');
    $('panel-virtual').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    setStatus('复盘失败');
    showHint(error.message, true);
  }
}

$('panel-virtual').addEventListener('click', (event) => {
  const startButton = event.target.closest('[data-start-contest]');
  if (startButton) {
    startVirtual(Number(startButton.dataset.startContest));
    return;
  }
  const reviewButton = event.target.closest('[data-review]');
  if (reviewButton) {
    loadVirtual({ reviewId: Number(reviewButton.dataset.review) });
    return;
  }
  if (event.target.closest('#finish-btn')) finishVirtual();
});

$('timer-finish').addEventListener('click', finishVirtual);

// ---------- 活动热力图 ----------

async function loadActivity() {
  if (!state.handle) return;
  try {
    // 按本机时区归日：数据库里存的是 UTC 秒，这里把偏移量传过去
    const offset = -new Date().getTimezoneOffset() * 60;
    const { activity } = await getJson(
      `/api/activity?handle=${encodeURIComponent(state.handle)}&offset=${offset}`,
    );
    state.activity = activity;
    renderHeatmap();
    renderRailWeek();
    markViewReady('panel-heatmap');
  } catch (error) {
    markViewReady('panel-heatmap');
    $('heatmap-summary').textContent = `活动记录加载失败：${error.message}`;
  }
}

/** 按分位数把每日数量分成 0~4 级，深浅随你自己的活跃度自适应。 */
function levelScale(counts) {
  const values = Object.values(counts).filter((n) => n > 0).sort((a, b) => a - b);
  if (!values.length) return () => 0;
  const pick = (p) => values[Math.min(values.length - 1, Math.floor(values.length * p))];
  const q1 = pick(0.25);
  const q2 = pick(0.5);
  const q3 = pick(0.75);
  return (n) => (n <= 0 ? 0 : n <= q1 ? 1 : n <= q2 ? 2 : n <= q3 ? 3 : 4);
}

function renderHeatmap() {
  if (!state.activity) return;
  const isSolved = state.heatmapMetric === 'solved';
  const counts = isSolved ? state.activity.solved : state.activity.submissions;
  const weeks = heatmapWeeks();
  const level = levelScale(counts);
  const unit = isSolved ? '题' : '次';

  const monthLabels = weeks.map((week) => {
    const first = parseDateKey(week[0].date);
    return first.getDate() <= 7 ? `${first.getMonth() + 1}月` : '';
  });

  // 只统计网格覆盖到的这一年，否则会把全部历史算进来，跟图上看到的对不上
  const rangeStart = weeks[0][0].date;
  const rangeEnd = dateKey(new Date());
  const inRange = Object.entries(counts).filter(([date]) => date >= rangeStart && date <= rangeEnd);
  const total = inRange.reduce((sum, [, n]) => sum + n, 0);
  const activeDays = inRange.filter(([, n]) => n > 0).length;
  const best = inRange.length ? Math.max(...inRange.map(([, n]) => n)) : 0;

  $('heatmap-summary').textContent = isSolved
    ? `这块图是最近一年（${rangeStart} 起）：通过 ${total} 道题，分布在 ${activeDays} 天里，单日最多 ${best} 题。`
    : `这块图是最近一年（${rangeStart} 起）：提交 ${total} 次，覆盖 ${activeDays} 天，单日最多 ${best} 次。`;

  const cells = weeks
    .map((week) => {
      const column = week
        .map((cell) => {
          if (cell.future) return '<div class="heatmap-cell" style="visibility:hidden"></div>';
          const n = counts[cell.date] ?? 0;
          return `<div class="heatmap-cell" data-level="${level(n)}" title="${cell.date} · ${n} ${unit}"></div>`;
        })
        .join('');
      return `<div class="heatmap-week">${column}</div>`;
    })
    .join('');

  const monthRow = monthLabels.map((label) => `<span>${label}</span>`).join('');
  $('heatmap-wrap').innerHTML = `
    <div class="heatmap-months">${monthRow}</div>
    <div class="heatmap-grid">${cells}</div>`;

  const legendCells = ['var(--hm-empty)', 'var(--hm1)', 'var(--hm2)', 'var(--hm3)', 'var(--hm4)']
    .map((color) => `<span class="heatmap-cell" style="background:${color}"></span>`)
    .join('');
  $('heatmap-legend').innerHTML =
    `<span>少</span>${legendCells}<span>多</span>` +
    `<span style="margin-left:10px">每天${isSolved ? '首次通过的题数' : '提交次数'}</span>`;

  const metricButtons = `
    <div class="theme-switch" style="margin-right:12px">
      <button type="button" class="theme-btn ${isSolved ? 'active' : ''}" data-metric="solved">过题数</button>
      <button type="button" class="theme-btn ${isSolved ? '' : 'active'}" data-metric="submissions">提交数</button>
    </div>`;
  const dots = Object.entries(PALETTE_COLORS)
    .map(([name, colors]) => {
      const active = state.palette === name ? 'active' : '';
      const style = `background:linear-gradient(135deg, ${colors[1]}, ${colors[3]})`;
      return `<button type="button" class="palette-dot ${active}" data-palette-value="${name}" title="${PALETTE_LABELS[name]}色" style="${style}"></button>`;
    })
    .join('');
  $('palette-switch').innerHTML = metricButtons + dots;
}

$('palette-switch').addEventListener('click', (event) => {
  const metric = event.target.closest('[data-metric]');
  if (metric) {
    state.heatmapMetric = metric.dataset.metric;
    renderHeatmap();
    return;
  }
  const dot = event.target.closest('[data-palette-value]');
  if (dot) {
    state.palette = dot.dataset.paletteValue;
    applyAppearance();
    renderHeatmap();
    saveSettings({ heatmapPalette: state.palette });
  }
});

// ---------- 训练日程 ----------

function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(text ?? '').replace(/[&<>"']/g, (char) => map[char]);
}

function formatMonthDay(key) {
  const date = parseDateKey(key);
  if (isEnglish) {
    return date.toLocaleDateString(intlLocale, { month: 'short', day: 'numeric', weekday: 'short' });
  }
  return `${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAY_LABELS[date.getDay()]}`;
}

/** 落后天数：整数就不带小数点，「0.5」这种半天的差距也写出来。 */
function formatDays(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** 「今天」卡片里的一行题，勾选用的属性和训练计划里的一致。 */
/* ---------- AI 题解 ---------- */

const solutionKeyOf = (problem) => `${problem.contestId}-${problem.index}`;

function findProblemByKey(key) {
  return state.planProblems.find((problem) => solutionKeyOf(problem) === key) ?? null;
}

/** 题单里那一小颗按钮：没生成过叫「AI 题解」，生成过就叫「看题解」。 */
function solutionButton(problem) {
  const key = solutionKeyOf(problem);
  const busy = state.solutionBusy.has(key);
  const has = state.solutions.has(key);
  // ⚠️ 别叫「看题解」：手感反馈那排里已经有一个「看题解」（= 这题是看了题解才会的），
  // 两个并排出现会被当成同一件事。
  const label = busy ? '生成中…' : has ? 'AI 题解 ✓' : 'AI 题解';
  const title = has ? 'AI 已经写过这道题了，点开看思路和代码' : '让 AI 写一份思路 + 代码';
  return `<button type="button" class="sol-btn${has ? ' has' : ''}${busy ? ' busy' : ''}"
    data-solution-key="${key}"${busy ? ' disabled' : ''} title="${title}">${label}</button>`;
}

/** 开局把已经生成过的题解一次性拉回来，按题号索引。 */
async function loadSolutions() {
  if (!state.handle) return;
  try {
    const data = await getJson(`/api/solutions?handle=${encodeURIComponent(state.handle)}`);
    state.solutions = new Map((data.solutions ?? []).map((item) => [item.problemKey, item]));
    renderTodayCard();
  } catch {
    /* 拉不到就算了，不影响别的功能 */
  }
}

function renderAiHint() {
  const box = $('ai-hint');
  if (!box) return;
  box.textContent = state.ai.keySet
    ? `已配置：${state.ai.model || '默认模型'}${state.ai.keyHint ? `（Key ${state.ai.keyHint}）` : ''}。今日题单里点「AI 题解」就能生成。`
    : '还没填 API Key，填完才能生成题解。';
}

/** 让服务端生成一道题的题解，成功后写进 state。 */
async function requestSolution(problem) {
  const key = solutionKeyOf(problem);
  state.solutionBusy.add(key);
  renderTodayCard();
  try {
    const data = await postJson('/api/solution/generate', { handle: state.handle, key });
    state.solutions.set(key, data.solution);
    return data.solution;
  } finally {
    state.solutionBusy.delete(key);
  }
}

/** 「生成今日题解」：逐题跑，进度看得见，单题失败不打断剩下的。 */
async function generateTodaySolutions() {
  if (!state.handle) {
    toast('先填上你的 Codeforces 用户名', { error: true });
    return;
  }
  if (!state.ai.keySet) {
    toast('还没配置 AI 接口。去「设置 → AI 题解」填一个 API Key。', { error: true, timeout: 9000 });
    return;
  }
  const overview = todaySnapshot();
  const list = overview?.todayProblems ?? [];
  if (!list.length) {
    toast('今天没有安排题目');
    return;
  }
  const pending = list.filter((problem) => !state.solutions.has(solutionKeyOf(problem)));
  if (!pending.length) {
    toast('今天这些题的题解都已经生成过了');
    return;
  }

  let ok = 0;
  const failed = [];
  for (let i = 0; i < pending.length; i += 1) {
    const problem = pending[i];
    setStatus(`正在生成题解 ${i + 1}/${pending.length}：${problem.name ?? ''}`);
    try {
      await requestSolution(problem);
      ok += 1;
    } catch (error) {
      failed.push(`${problem.name ?? solutionKeyOf(problem)}（${error.message}）`);
    }
    renderTodayCard();
  }
  setStatus('计划已生成');
  if (failed.length) {
    toast(`题解完成 ${ok} 道，${failed.length} 道失败：${failed[0]}${failed.length > 1 ? ' …' : ''}`, {
      error: true,
      timeout: 14000,
    });
  } else {
    toast(`题解生成完成，共 ${ok} 道`);
  }
}

async function copySolutionCode(code) {
  if (!code) {
    toast('还没有代码', { error: true });
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    toast('代码已复制');
  } catch {
    toast('复制失败，手动选一下吧', { error: true });
  }
}

/**
 * 极简 Markdown：题解里的思路大多是「小标题 + 列表 + 加粗 + 行内代码」，
 * 一个完整的 Markdown 渲染器太重，这些够用了。
 */
function renderMarkdownLite(text) {
  const inline = (value) =>
    escapeHtml(value)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const out = [];
  let listOpen = false;
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.trimEnd();
    const item = /^\s*(?:[-*·]|\d+[.、)])\s+(.*)$/.exec(line);
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line);
    if (item) {
      if (!listOpen) {
        out.push('<ul>');
        listOpen = true;
      }
      out.push(`<li>${inline(item[1])}</li>`);
      continue;
    }
    if (listOpen) {
      out.push('</ul>');
      listOpen = false;
    }
    if (heading) out.push(`<h4>${inline(heading[1])}</h4>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (listOpen) out.push('</ul>');
  return out.join('\n');
}

/** 题解弹窗：左边思路、下面代码，能复制、能重新生成。 */
function openSolutionDialog(problem) {
  const key = solutionKeyOf(problem);
  const existing = state.solutions.get(key);

  const wrap = document.createElement('div');
  wrap.className = 'team-dialog-backdrop solution-backdrop';
  wrap.innerHTML = `
    <div class="team-dialog solution-dialog" role="dialog" aria-modal="true">
      <div class="solution-head">
        <div class="solution-title">
          <h3>${escapeHtml(problem.name ?? key)}</h3>
          <p class="solution-meta">
            ${escapeHtml(problemCodeText(problem))}
            ${problem.rating ? ` · 难度 ${problem.rating}` : ''}
            ${existing?.model ? ` · ${escapeHtml(existing.model)}` : ''}
            ${existing && existing.fromStatement === false ? ' · 没取到题面，凭题号生成' : ''}
          </p>
        </div>
        <button type="button" class="solution-close" id="sol-close" title="关闭">×</button>
      </div>
      <div class="solution-body" id="sol-body"></div>
      <div class="team-dialog-actions">
        <button type="button" class="btn" id="sol-open">去题目页</button>
        <button type="button" class="btn primary" id="sol-regen">${existing ? '重新生成' : '生成题解'}</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);

  const body = wrap.querySelector('#sol-body');
  const render = () => {
    const current = state.solutions.get(key);
    const busy = state.solutionBusy.has(key);
    if (!current) {
      body.innerHTML = busy
        ? '<p class="solution-loading">正在让 AI 写题解…（一道题通常十几秒到一分钟）</p>'
        : '<p class="subtle">还没有题解。点下面的「生成题解」，AI 会给出思路和代码。</p>';
      return;
    }
    body.innerHTML =
      `<div class="solution-idea">${renderMarkdownLite(current.idea || '（模型没给思路）')}</div>` +
      (current.code
        ? `<div class="solution-code">
             <div class="solution-code-head">
               <span>代码 · ${escapeHtml(current.lang === 'python' ? 'Python' : 'C++')}</span>
               <button type="button" class="btn small" id="sol-copy">复制</button>
             </div>
             <pre><code>${escapeHtml(current.code)}</code></pre>
           </div>`
        : '');
    body.querySelector('#sol-copy')?.addEventListener('click', () => copySolutionCode(current.code));
  };
  render();

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    wrap.remove();
  };
  const onKey = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('click', (event) => {
    if (event.target === wrap) close();
  });
  wrap.querySelector('#sol-close').addEventListener('click', close);
  wrap.querySelector('#sol-open').addEventListener('click', () => {
    window.open(problemHref(problem), '_blank', 'noreferrer');
  });
  wrap.querySelector('#sol-regen').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = '生成中…';
    state.solutionBusy.add(key);
    render();
    try {
      await requestSolution(problem);
      render();
      button.textContent = '重新生成';
    } catch (error) {
      body.insertAdjacentHTML('afterbegin', `<p class="hint error">生成失败：${escapeHtml(error.message)}</p>`);
      button.textContent = '重试';
    } finally {
      button.disabled = false;
      state.solutionBusy.delete(key);
    }
  });
}

function todayRow(problem) {
  const key = `${problem.contestId}-${problem.index}`;
  const isDone = state.done.has(key);
  const tags = state.hideTags ? '' : tagSpans(problem.tags, 3);
  return `<div class="today-row ${isDone ? 'done' : ''}">
    <input type="checkbox" ${isDone ? 'checked' : ''}
           data-contest="${problem.contestId}" data-index="${problem.index}" />
    <span class="problem-code">${problemCodeText(problem)}</span>
    <span class="today-name">
      <a class="problem-name" href="${problemHref(problem)}" target="_blank" rel="noreferrer">${problem.name}</a>
      ${platformBadge(problem)}
      ${state.luoguKeys.has(key) ? '<span class="solved-elsewhere">洛谷做过</span>' : ''}
      ${tags ? `<span class="today-tags">${tags}</span>` : ''}
    </span>
    <span class="today-stage">第 ${problem.stage ?? 1} 阶段</span>
    ${ratingBadge(problem.rating)}
    ${solutionButton(problem)}
    ${feedbackButtons(key)}
    ${swapControls(problem)}
  </div>`;
}

/**
 * 换一道 / 放最后。今日卡片和训练计划里用的是同一套 data 属性和同一套处理函数，
 * 所以在哪一页点效果都一样（换完两边都会重画）。
 */
function swapControls(problem) {
  const key = `${problem.contestId}-${problem.index}`;
  const swap = problem.swappedFrom
    ? `<button type="button" class="swap-btn" data-swap-undo="${problem.swappedFrom}" title="换回系统推荐的那道题">还原</button>`
    : `<button type="button" class="swap-btn" data-swap-key="${key}" title="换一道同方向、难度差不多的题">换一道</button>`;
  const defer = problem.deferred
    ? `<button type="button" class="swap-btn" data-defer-undo="${key}" title="取消「放到最后」">取消</button>`
    : `<button type="button" class="swap-btn" data-defer-key="${key}" title="挪到本阶段最后再做">放最后</button>`;
  return `<span class="today-actions">${swap}${defer}</span>`;
}

/**
 * 「今天」这张卡片：今天做哪几题、做到哪了、距计划结束还有几天、已经落后几天。
 *
 * 数字都在 todayOverview() 里算（那里写了为什么这么算），这里只管摆放。
 * 卡片里的勾和训练计划里的勾是同一个动作，勾完进度条立刻变。
 */
function renderTodayCard() {
  const box = $('today-card');
  if (!box) return;
  box.classList.remove('hidden');

  if (!state.planData || !state.schedule) {
    box.innerHTML =
      '<div class="today-head"><span class="today-title">今天</span></div>' +
      '<p class="subtle">还没有训练计划。在下面的「设定目标」里填好目标分数、点「生成训练计划」，这里就会显示今天该做哪几题。</p>';
    return;
  }

  const overview = todaySnapshot();
  if (!overview) return;

  const total = overview.todayProblems.length;
  const doneToday = overview.todayDone;
  const allDone = overview.totalProblems > 0 && overview.doneCount >= overview.totalProblems;
  const behind = overview.behindDays;

  const head =
    '<div class="today-head">' +
    `<div class="today-when"><span class="today-title">今天</span>` +
    `<span class="today-date">${formatMonthDay(overview.todayKey)}</span></div>` +
    (total
      ? `<div class="today-progress">
           <div class="today-bar${doneToday === total ? ' full' : ''}">
             <span style="width:${Math.round((doneToday / total) * 100)}%"></span>
           </div>
           <span class="today-count"><b>${doneToday}</b>/${total} 题</span>
           <button type="button" class="btn small" id="gen-solutions" title="让 AI 把这些题的思路和代码都写出来">AI 题解</button>
           <button type="button" class="btn small" id="copy-today">复制题单</button>
         </div>`
      : '') +
    '</div>';

  const nextText = overview.nextDay
    ? `，下一批在 ${formatMonthDay(overview.nextDay.date)}（${overview.nextDay.problems.length} 题）`
    : '';
  let body;
  if (total) {
    body = `<div class="today-list">${segmentTodayRows(overview.todayProblems)}</div>`;
  } else if (overview.restDay) {
    body = `<p class="subtle">今天休息${
      overview.restDay.reason ? `（${escapeHtml(overview.restDay.reason)}）` : ''
    }${nextText}。</p>`;
  } else if (allDone) {
    body = '<p class="subtle">计划里的题都做完了。想再来一轮，就在「设定目标」里点「重新生成计划」。</p>';
  } else if (!overview.inRange) {
    body = '<p class="subtle">计划的排期已经走完了，但还有题没做完。点「重新生成计划」可以重新排一份。</p>';
  } else {
    body = '<p class="subtle">今天没有安排题目。</p>';
  }

  const deadline =
    overview.daysLeft > 0
      ? `距计划结束 <b>${overview.daysLeft}</b> 天`
      : overview.daysLeft === 0
        ? '今天是计划的最后一天'
        : `计划已到期 <b>${-overview.daysLeft}</b> 天`;

  const behindText = allDone
    ? '计划里的题都做完了'
    : behind >= 0.5
      ? `落后 <b>${formatDays(behind)}</b> 天（累计欠 ${overview.dueCount - overview.doneCount} 题）`
      : behind <= -0.5
        ? `超前 <b>${formatDays(-behind)}</b> 天`
        : '跟得上计划';
  const behindClass = behind >= 0.5 && !allDone ? 'warn' : 'ok';

  // 从补题队列「排进今天」的那几道：不进进度条（它们不在计划里），
  // 单独列一行，勾选在「训练日程」里做。
  const extras = state.extras?.[overview.todayKey] ?? [];
  const extrasLine = extras.length
    ? `<p class="subtle today-extra">另外从补题队列排进来 ${extras.length} 道：${extras
        .map(
          (problem) =>
            `<a href="${problemHref(problem)}" target="_blank" rel="noreferrer">${problemCodeText(problem)}</a>`,
        )
        .join('、')}（在训练日程里勾选）</p>`
    : '';

  box.innerHTML =
    head +
    body +
    extrasLine +
    // 「补一个方向」可以在设置里关掉：不想每天被这个入口勾着加题的人就关
    (total && state.extraAxis
      ? `<div class="today-extra">
           <select id="extra-axis" title="选一个方向，临时加三道题进今天">${(state.planData.axes ?? [])
             .map((row) => `<option value="${escapeHtml(row.axis)}">${escapeHtml(row.axis)}</option>`)
             .join('')}</select>
           <button type="button" class="btn small" id="extra-add">今天补一个方向</button>
         </div>`
      : '') +
    `<div class="today-foot">
       <span>${deadline}</span>
       <span class="today-sep">·</span>
       <span class="today-behind ${behindClass}">${behindText}</span>
     </div>` +
    (retroLine(state.retro) ? `<p class="subtle today-retro">${escapeHtml(retroLine(state.retro))}</p>` : '');

  // 今天这张卡一变，右栏的进度环也要跟着走
  renderRailProgress();
}

/**
 * 今日题单按「比我现在的水平低 / 差不多 / 高」切成三段。
 * 段界跟着当前 rating 走，不写死分数——换个账号、上个分都不用改代码。
 */
function todaySegments() {
  const base = Number.isFinite(state.rating) && state.rating > 0 ? state.rating : 1600;
  return [
    { key: 'warm', tag: '热身', note: '找回手感', lo: -Infinity, hi: base - 150 },
    { key: 'main', tag: '主攻', note: '这一段的主战场', lo: base - 150, hi: base + 250 },
    { key: 'push', tag: '冲刺', note: '踮脚够得着', lo: base + 250, hi: Infinity },
  ];
}

function segmentTodayRows(problems) {
  const sorted = [...problems].sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));
  let html = '';
  for (const seg of todaySegments()) {
    const rows = sorted.filter((problem) => {
      const rating = problem.rating ?? 0;
      return rating > seg.lo && rating <= seg.hi;
    });
    if (!rows.length) continue;
    html += `<div class="seg-head ${seg.key}">
      <span class="seg-tag">${seg.tag}</span>
      <span class="seg-note">${rows.length} 题 · ${seg.note}</span>
    </div>`;
    html += rows.map((problem) => todayRow(problem)).join('');
  }
  return html || sorted.map((problem) => todayRow(problem)).join('');
}

function rebuildSchedule({ skipPin = false } = {}) {
  if (!state.planProblems.length) return;
  // 从「计划定下来的那天」开始排，而不是从今天开始：
  // 每天的题固定下来，日历不会因为今天勾了一道题就整条往前挪。
  // 已经过去的日子上面有钉子（见 layoutWithPins），它们原样摆回去，
  // 剩下的题从最后一个钉住的日子之后接着铺。
  state.schedule = layoutWithPins({
    problems: state.planProblems,
    pinnedDays: state.pinnedDays,
    weekly: state.weekly,
    restDays: state.restDays,
    dayOff: state.dayOff,
    startDate: state.planStart ?? new Date(),
  });
  if (!state.calCursor) {
    const now = new Date();
    state.calCursor = { year: now.getFullYear(), month: now.getMonth() };
  }
  if (!state.selectedDate) state.selectedDate = dateKey(new Date());
  renderSchedule();
  renderTodayCard();
  // 把过去的日子钉进库：不钉的话，下次计划顺序或设置一变，昨天做过的题就换人了。
  if (!skipPin) syncSchedulePins();
  // 日程一变就可能多出「过期没打勾」的题，顺手收进待补题。
  // loadMakeup 里也调了一次（那是给「刚打开这一页」用的），签名挡着不会重复请求。
  if (state.makeup.loaded) {
    collectMakeupFromSchedule().then((added) => {
      if (added) loadMakeup();
    });
  }
}

/** 服务端回来的钉子：计划里还翻得到的优先用计划那份（带阶段、方向）。 */
function resolvePinnedDays(raw) {
  const byKey = new Map(
    state.planProblems.map((problem) => [`${problem.contestId}-${problem.index}`, problem]),
  );
  const out = {};
  for (const [date, list] of Object.entries(raw ?? {})) {
    if (!Array.isArray(list) || !list.length) continue;
    out[date] = list.map((problem) => byKey.get(`${problem.contestId}-${problem.index}`) ?? problem);
  }
  return out;
}

/** 钉子签名：日期 + 那天的题号顺序。没变就不重复写库。 */
function pinSignatureOf(days) {
  return Object.keys(days ?? {})
    .sort()
    .map((date) => `${date}:${(days[date] ?? []).map((p) => `${p.contestId}-${p.index}`).join(',')}`)
    .join('|');
}

let pinSyncing = false;

/**
 * 把「已经过去的日子」钉进库。
 *
 * 为什么非钉不可：日程是每次打开时现算的，只要计划顺序、每周题量、休息日任何一项变了，
 * 过去那些天就会跟着重排——昨天做完的题第二天换了另一道，换进来的题没做过，
 * 又会被当成「过期没做完」收进待补题。
 *
 * 只报今天以前的：今天以后的安排要跟着设置走，钉住就改不动了；
 * 想重排今天以后，点右上角「重新生成计划」。
 */
async function syncSchedulePins() {
  if (pinSyncing || !state.handle || !state.schedule?.days?.length) return;
  const todayKey = dateKey(new Date());
  const frozen = {};
  for (const day of state.schedule.days) {
    if (!day.problems.length || day.date >= todayKey) continue;
    frozen[day.date] = day.problems;
  }
  const signature = pinSignatureOf(frozen);
  if (signature === state.pinSignature) return;
  state.pinSignature = signature;
  pinSyncing = true;
  try {
    const res = await postJson('/api/schedule/pin', {
      handle: state.handle,
      days: Object.entries(frozen).map(([date, list]) => ({
        date,
        problems: list.map((problem) => `${problem.contestId}-${problem.index}`),
      })),
    });
    const next = resolvePinnedDays(res?.schedule);
    if (pinSignatureOf(next) === signature) return;
    // 服务端存下的和我们算出的是两回事（比如某天它认定已经是历史、不接受改动）。
    // 以库里的为准重排一次，别让界面和库里各说各话。
    state.pinnedDays = next;
    state.pinSignature = pinSignatureOf(next);
    rebuildSchedule({ skipPin: true });
  } catch {
    /* 写库失败就当这次没钉上，下次重排再试 */
  } finally {
    pinSyncing = false;
  }
}

function renderSchedule() {
  markViewReady('panel-schedule');
  const schedule = state.schedule;
  if (!schedule) {
    $('schedule-summary').textContent = '先生成训练计划，再来排日程。';
    return;
  }

  // 过去的日子已经钉死，说明一下——不然改了题量发现前几天没动会以为是 bug
  const lockedDays = state.schedule.pinnedDates?.length ?? 0;
  const lockedNote = lockedDays
    ? `已经过去的那 ${lockedDays} 天锁定了（哪天做哪几题不再变，重排只动今天以后）。`
    : '';
  $('schedule-summary').textContent =
    `从 ${formatMonthDay(schedule.startDate)} 开始，到 ${formatMonthDay(schedule.endDate)} 做完 ${schedule.totalProblems} 题；` +
    `今天安排 ${schedule.byDate.get(dateKey(new Date()))?.problems.length ?? 0} 题。` +
    `平均每个做题日 ${schedule.perActiveDay} 题，中间有 ${schedule.restDates.length} 天不安排任务。` +
    lockedNote;

  $('rest-picker').innerHTML = WEEKDAY_LABELS.map((label, index) => {
    const active = state.restDays.includes(index) ? 'active' : '';
    return `<button type="button" class="rest-chip ${active}" data-rest-day="${index}">${label}</button>`;
  }).join('');

  renderMonthCalendar();
  renderDayDetail();
  renderUpcoming();
}

function renderMonthCalendar() {
  const { year, month } = state.calCursor;
  $('cal-title').textContent = isEnglish
    ? new Date(year, month, 1).toLocaleDateString(intlLocale, { year: 'numeric', month: 'long' })
    : `${year} 年 ${month + 1} 月`;
  $('cal-weekdays').innerHTML = WEEKDAY_LABELS.map(
    (label) => `<span>${isEnglish ? label : label.slice(1)}</span>`,
  ).join('');

  const today = dateKey(new Date());
  const maxQuota = Math.max(1, ...state.schedule.days.map((day) => day.quota));
  const offMap = new Map(state.schedule.restDates.map((item) => [item.date, item]));

  $('cal-grid').innerHTML = monthMatrix(year, month)
    .flat()
    .map((cell) => {
      const day = state.schedule.byDate.get(cell.date);
      const off = offMap.get(cell.date);
      const classes = ['cal-cell'];
      if (!cell.inMonth) classes.push('dim');
      if (cell.date === today) classes.push('today');
      if (cell.date === state.selectedDate) classes.push('selected');
      if (cell.date < today) classes.push('past');

      let body = '<span class="cal-quota">—</span>';
      if (off) {
        body = `<span class="cal-note">${off.reason ? `休息 · ${escapeHtml(off.reason)}` : '休息'}</span>`;
      } else if (day) {
        const level = Math.max(1, Math.min(4, Math.ceil((day.quota / maxQuota) * 4)));
        const width = Math.round((day.quota / maxQuota) * 100);
        body =
          `<span class="cal-quota">${day.quota} 题</span>` +
          `<div class="cal-bar"><span style="width:${width}%;background:var(--hm${level})"></span></div>`;
      }

      return `<div class="${classes.join(' ')}" data-cal-date="${cell.date}"><span class="cal-day">${cell.day}</span>${body}</div>`;
    })
    .join('');

  $('cal-legend').textContent = '点任意一天可标记「这天没空」，后面的安排会自动顺延，总题量不变';
}

// 日程里「额外安排」那几个勾：走和计划、今天卡片同一条路
$('day-detail').addEventListener('change', (event) => {
  const checkbox = event.target.closest('input[data-extra-contest]');
  if (!checkbox) return;
  markProblemDone(Number(checkbox.dataset.extraContest), checkbox.dataset.extraIndex, checkbox.checked);
  renderDayDetail();
});

// 日程里「额外安排」的移除按钮
$('day-detail').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-extra-remove]');
  if (!button || !state.handle || !state.selectedDate) return;
  const key = button.dataset.extraRemove;
  const contestId = Number(key.slice(0, key.indexOf('-')));
  const index = key.slice(key.indexOf('-') + 1);
  const date = state.selectedDate;
  try {
    await fetch('/api/schedule/extra', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle: state.handle, date, contestId, index }),
    });
    if (state.extras[date]) {
      state.extras[date] = state.extras[date].filter((p) => `${p.contestId}-${p.index}` !== key);
    }
    renderDayDetail();
    renderTodayCard();
    setStatus('已从这天移除');
  } catch {
    setStatus('移除失败');
  }
});

/** 某一天里「从补题队列排进来的」那几道题。 */
function extrasBlock(dateKeyValue) {
  const extras = state.extras?.[dateKeyValue] ?? [];
  if (!extras.length) return '';
  const rows = extras
    .map(
      (problem) => {
        const key = `${problem.contestId}-${problem.index}`;
        const isDone = state.done.has(key);
        return `
      <tr class="${isDone ? 'done' : ''}">
        <td style="width:28px">
          <input type="checkbox" ${isDone ? 'checked' : ''}
                 data-extra-contest="${problem.contestId}" data-extra-index="${problem.index}" />
        </td>
        <td class="problem-code">${problemCodeText(problem)}</td>
        <td><a class="problem-name" href="${problemHref(problem)}" target="_blank" rel="noreferrer">${escapeHtml(problem.name)}</a>${platformBadge(problem)}
            ${state.hideTags ? '' : `<div class="problem-tags">${tagSpans(problem.tags, 3)}</div>`}</td>
        <td style="width:70px">${ratingBadge(problem.rating)}</td>
        <td style="width:86px"><button type="button" class="swap-btn"
                data-extra-remove="${problem.contestId}-${problem.index}">移除</button></td>
      </tr>`;
      },
    )
    .join('');
  return `<h4 class="settings-sub">额外安排（从补题队列排进来的）</h4>
    <table class="problem-table">${rows}</table>`;
}

function renderDayDetail() {
  const key = state.selectedDate;
  if (!key) {
    $('day-detail').innerHTML = '';
    return;
  }

  const day = state.schedule.byDate.get(key);
  const off = state.schedule.restDates.find((item) => item.date === key);
  const weekdayOff = state.restDays.includes(parseDateKey(key).getDay());
  const isOff = Boolean(off);

  const status = isOff
    ? '这天不安排任务'
    : day
      ? `安排 ${day.problems.length} 题${day.pinned ? ' · 已锁定' : ''}`
      : '不在计划时间范围内';

  let actions;
  if (weekdayOff) {
    actions = '<span class="stage-meta">这天属于每周固定休息，取消上面「每周固定休息」里的勾选即可恢复</span>';
  } else {
    actions =
      `<input type="text" id="day-note" placeholder="原因，例如：聚餐（可留空）" value="${escapeHtml(off?.reason ?? '')}" />` +
      `<button class="btn" id="day-toggle">${isOff ? '这天恢复做题' : '这天不做题'}</button>`;
  }

  const header = `
    <div class="day-detail-head">
      <div><strong>${formatMonthDay(key)}</strong> <span class="stage-meta">${status}</span></div>
      <div class="day-detail-actions">${actions}</div>
    </div>`;

  if (!day || isOff) {
    $('day-detail').innerHTML =
      header +
      `<p class="subtle">${isOff ? '这天休息，题目会自动顺延到后面，总量不变。' : '这一天没有安排题目。'}</p>` +
      extrasBlock(key);
  } else {
    const stageOf = day.problems[0]?.stage ?? 1;
    const rows = day.problems
      .map(
        (problem) => {
          const key = `${problem.contestId}-${problem.index}`;
          // 日程锚在计划开始那天，所以过去的日子会出现在日历上；
          // 做过的题在这里也标出来，免得以为自己漏了。
          const isDone = state.done.has(key);
          return `
      <tr class="${isDone ? 'done' : ''}">
        <td class="problem-code">${problemCodeText(problem)}</td>
        <td><a class="problem-name" href="${problemHref(problem)}" target="_blank" rel="noreferrer">${problem.name}</a>${platformBadge(problem)}
            ${isDone ? '<span class="done-mark">已通过</span>' : ''}
            ${state.luoguKeys.has(key) ? '<span class="solved-elsewhere">洛谷做过</span>' : ''}
            ${state.hideTags ? '' : `<div class="problem-tags">${tagSpans(problem.tags, 3)}</div>`}</td>
        <td style="width:70px">${ratingBadge(problem.rating)}</td>
        <td style="width:86px" class="problem-tags">第 ${problem.stage ?? stageOf} 阶段</td>
      </tr>`;
        },
      )
      .join('');
    $('day-detail').innerHTML =
      header +
      (day.pinned
        ? '<p class="subtle">这天已经过去，题目锁定了——改题量、休息日、换一道都不会再动它，待补题也只按这里的记录算。</p>'
        : '') +
      `<table class="problem-table">${rows}</table>` +
      extrasBlock(key);
  }

  const toggle = $('day-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      if (Object.hasOwn(state.dayOff, key)) delete state.dayOff[key];
      else state.dayOff[key] = $('day-note')?.value.trim() ?? '';
      saveSettings({ dayOff: state.dayOff });
      rebuildSchedule();
    });
  }

  const note = $('day-note');
  if (note && isOff) {
    note.addEventListener('change', () => {
      state.dayOff[key] = note.value.trim();
      saveSettings({ dayOff: state.dayOff });
      rebuildSchedule();
    });
  }
}

function renderUpcoming() {
  // 过去的日子不用再列了，从今天往后看
  const todayKey = dateKey(new Date());
  const upcoming = state.schedule.days.filter((day) => day.date >= todayKey).slice(0, 10);
  if (!upcoming.length) {
    $('upcoming-list').innerHTML = '';
    return;
  }
  $('upcoming-list').innerHTML =
    '<div class="stage-meta" style="margin-bottom:8px">接下来的安排（点一行可以跳到那天）</div>' +
    upcoming
      .map((day) => {
        const names = day.problems
          .slice(0, 4)
          .map(problemCodeText)
          .join(' · ');
        const more = day.problems.length > 4 ? ` 等 ${day.problems.length} 题` : '';
        return `<div class="upcoming-row" data-cal-date="${day.date}">
          <span class="upcoming-date">${formatMonthDay(day.date)}</span>
          <span class="upcoming-count">${day.problems.length} 题</span>
          <span class="upcoming-problems">${names}${more}</span>
        </div>`;
      })
      .join('');
}

$('panel-schedule').addEventListener('click', (event) => {
  const nav = event.target.closest('[data-cal-nav]');
  if (nav) {
    const cursor = state.calCursor ?? { year: new Date().getFullYear(), month: new Date().getMonth() };
    const next = new Date(cursor.year, cursor.month + Number(nav.dataset.calNav), 1);
    state.calCursor = { year: next.getFullYear(), month: next.getMonth() };
    renderMonthCalendar();
    return;
  }
  const target = event.target.closest('[data-cal-date]');
  if (target && state.schedule) {
    state.selectedDate = target.dataset.calDate;
    renderMonthCalendar();
    renderDayDetail();
  }
});

$('rest-picker').addEventListener('click', (event) => {
  const chip = event.target.closest('[data-rest-day]');
  if (!chip) return;
  const day = Number(chip.dataset.restDay);
  state.restDays = state.restDays.includes(day)
    ? state.restDays.filter((value) => value !== day)
    : [...state.restDays, day].sort((a, b) => a - b);
  saveSettings({ restDays: state.restDays });
  rebuildSchedule();
});

$('schedule-reset').addEventListener('click', () => {
  state.dayOff = {};
  saveSettings({ dayOff: {} });
  rebuildSchedule();
});

// 「从今天重排」：计划一旦被调花（历史任务被改写、欠题对不上），给一条明确的回到起点的路。
// 只清排期相关的东西（日期钉子 + 旧日程自动收的待补题），勾选和做题记录一条不动。
$('schedule-restart')?.addEventListener('click', async () => {
  if (!state.handle) {
    showHint('先在设置里填 Codeforces 用户名，才能重排日程。', true);
    return;
  }
  // 先把目标分验了：不然钉子已经拔了、计划却没生成出来，日程就成了空白
  const target = Number($('target-input').value);
  if (!Number.isFinite(target) || target < 800 || target > 4000) {
    showHint('目标 rating 请填 800 到 4000 之间的数字，再重排。', true);
    return;
  }
  const ok = window.confirm(
    '从今天重新排一遍？\n\n' +
      '· 过去的日期钉子全部拔掉，日历从今天重新开始铺\n' +
      '· 旧日程自动收进「待补题」的那些会清掉（你自己手动加的、已经补掉的都留着）\n' +
      '· 你点过的勾不动，做题记录也不动\n\n' +
      '按当前目标分和每周题量重新生成一份计划。',
  );
  if (!ok) return;
  const button = $('schedule-restart');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '重排中…';
  let reset = null;
  try {
    reset = await postJson('/api/schedule/reset', { handle: state.handle });
    state.pinnedDays = {};
    state.pinSignature = '';
    state.makeup.loaded = false;
    await generatePlan(true, { scroll: false, quiet: true });
    await loadMakeup();
    showHint(
      reset.pins || reset.makeup
        ? `已从今天重排：清掉 ${reset.pins} 天的排期记录、${reset.makeup} 道自动收的待补题。`
        : '已从今天重排。',
    );
  } catch (error) {
    // 钉子已经拔了的话要说清楚，别让人以为一切照旧
    showHint(
      reset
        ? `日期钉子已清掉，但新计划没生成出来：${error.message}。修好后再点一次「重新生成计划」。`
        : `重排失败：${error.message}`,
      true,
    );
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});

/** 两个每周题量输入框绑同一个值，改哪个都同步。 */
function syncWeekly(value, source) {
  const weekly = Math.max(1, Math.round(Number(value) || 10));
  state.weekly = weekly;
  if (source !== 'main') $('weekly-input').value = weekly;
  if (source !== 'schedule') $('weekly-input-2').value = weekly;
  saveSettings({ weekly });
  rebuildSchedule();
}

$('weekly-input').addEventListener('change', (event) => syncWeekly(event.target.value, 'main'));
$('weekly-input-2').addEventListener('change', (event) => syncWeekly(event.target.value, 'schedule'));

loadCalendar();

/** 底部显示版本号，方便确认装的是哪一版。 */
async function loadVersion() {
  try {
    const { version } = await getJson('/api/health');
    if (version) $('app-version').textContent = `v${version}`;
  } catch {
    $('app-version').textContent = '';
  }
}

loadVersion();

// ---------- 更新检查 ----------
//
// 只做「发现新版本 → 一键打开下载页」：安装包是 NSIS，自动装要签名 + electron-updater，
// 还要管理员权限。相比之下「提示 + 打开下载页」零依赖、也不会在别人机器上乱装东西。
// 服务端把结果缓存 6 小时（GitHub 未登录限额每小时 60 次），启动时问一次几乎不花时间。
const UPDATE_DISMISS_KEY = 'acm-update-dismissed';
// 上次尝试的时间（本地记一份：断网时服务端不会给 checkedAt，靠它别每次切窗口都去撞墙）
let lastUpdateAttempt = 0;

function updateDismissedVersion() {
  try {
    return localStorage.getItem(UPDATE_DISMISS_KEY) ?? '';
  } catch {
    return ''; // 隐私模式存不了，下次还会提示，不影响使用
  }
}

function dismissUpdate(version) {
  try {
    localStorage.setItem(UPDATE_DISMISS_KEY, String(version ?? ''));
  } catch {
    /* 同上 */
  }
}

/** 外链交给系统浏览器：Electron 主进程的 setWindowOpenHandler 会接住。 */
function openExternal(url) {
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
}

/** Release 正文是 Markdown，这里只做去标记的轻量处理，不引第三方渲染库。 */
function releaseNotesText(markdown) {
  return String(markdown ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '· ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatPublishedAt(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** 页脚的小标签：有新版本时点亮，点它直接跳到设置里的更新卡片。 */
function paintUpdatePill(info) {
  const pill = $('update-pill');
  if (!pill) return;
  const newer = Boolean(info?.newer);
  pill.classList.toggle('hidden', !newer);
  if (newer) pill.textContent = `有新版本 v${info.latest}`;
}

/** 设置页里的更新卡片：新版给下载按钮 + 更新说明，最新版就一行字。 */
function renderUpdateResult(info, { manual = false } = {}) {
  const box = $('update-result');
  if (!box) return;
  box.classList.remove('hidden');
  if (!info?.newer) {
    // 一行字就别套个框了，看着像还没加载完
    box.classList.add('update-plain');
    const stale = info?.stale ? '（这是上次的结果，刚才没连上 GitHub）' : '';
    const when = info?.checkedAt ? ` · ${new Date(Number(info.checkedAt)).toLocaleTimeString(intlLocale, { hour: '2-digit', minute: '2-digit' })}` : '';
    box.innerHTML = `<p class="subtle update-latest">已经是最新的 v${escapeHtml(String(info?.current ?? ''))}${escapeHtml(when)}${escapeHtml(stale)}</p>`;
    return;
  }
  box.classList.remove('update-plain');
  const notes = releaseNotesText(info.notes);
  const published = formatPublishedAt(info.publishedAt);
  box.innerHTML = `
    <div class="update-head">
      <b>有新版本 v${escapeHtml(String(info.latest))}</b>
      <span class="subtle">当前 v${escapeHtml(String(info.current ?? ''))}${published ? ` · ${published} 发布` : ''}</span>
    </div>
    <div class="platform-row">
      ${info.downloadUrl ? `<button type="button" class="btn primary" id="update-download">下载 ${escapeHtml(info.assetName ?? '安装包')}</button>` : ''}
      <button type="button" class="btn" id="update-page">打开下载页面</button>
      ${notes ? '<button type="button" class="btn" id="update-notes-toggle">这版改了什么</button>' : ''}
      <button type="button" class="btn ghost" id="update-skip">这个版本先不提醒</button>
    </div>
    ${notes ? '<pre class="update-notes hidden" id="update-notes"></pre>' : ''}`;
  // 正文用 textContent 塞：Release 里真有尖括号也不会被当成标签
  const notesEl = $('update-notes');
  if (notesEl) notesEl.textContent = notes;
  $('update-download')?.addEventListener('click', () => openExternal(info.downloadUrl ?? info.pageUrl));
  $('update-page')?.addEventListener('click', () => openExternal(info.pageUrl));
  $('update-notes-toggle')?.addEventListener('click', () => {
    const hidden = notesEl?.classList.toggle('hidden');
    $('update-notes-toggle').textContent = hidden ? '这版改了什么' : '收起更新说明';
    // 说明是往下展开的，不拽一下的话它正好落在屏幕外面，点了像没反应
    if (!hidden) notesEl?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  $('update-skip')?.addEventListener('click', () => {
    dismissUpdate(info.latest);
    // 只是不再弹 toast；页脚的小标签留着，想装的时候还找得到
    showHint(`v${info.latest} 不再弹提示。页脚那个小标签还在，点它随时能回来下载。`);
  });
  if (manual) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/**
 * 问一次更新。
 * @param {{force?: boolean, silent?: boolean}} options
 *   force  —— 跳过服务端 6 小时缓存（手动点按钮时用）
 *   silent —— 启动时的自动检查：失败不弹提示、忽略过的版本不再弹 toast
 */
async function checkForUpdates({ force = false, silent = false } = {}) {
  lastUpdateAttempt = Date.now();
  try {
    const info = await getJson(`/api/update-check${force ? '?force=1' : ''}`);
    state.update = info;
    paintUpdatePill(info);
    renderUpdateResult(info, { manual: force });
    if (!info.newer) return info;
    if (silent && updateDismissedVersion() === String(info.latest)) return info;
    toast(`发现新版本 v${info.latest}（现在是 v${info.current}）`, {
      timeout: 15000,
      action: {
        label: '去下载',
        run: () => openExternal(info.downloadUrl ?? info.pageUrl),
      },
    });
    return info;
  } catch (error) {
    // 启动时断网是常态（比如刚开机没连上），不打扰
    if (!silent) showHint(`检查更新失败：${error.message}`, true);
    return null;
  }
}

// 启动 6 秒后再问：别和计划生成抢带宽，那时候窗口早就能用了
setTimeout(() => checkForUpdates({ silent: true }), 6000);

// 应用常开好几天的话，缓存早过期了。回到窗口时补问一次（6 小时内不重复）
const UPDATE_RECHECK_MS = 6 * 60 * 60 * 1000;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const last = Math.max(lastUpdateAttempt, Number(state.update?.checkedAt ?? 0));
  if (Date.now() - last < UPDATE_RECHECK_MS) return;
  checkForUpdates({ silent: true });
});

$('update-pill')?.addEventListener('click', () => {
  showView('panel-settings');
  if (state.update?.newer) renderUpdateResult(state.update, { manual: true });
  else checkForUpdates({ force: true });
});

/** 页脚的交流群入口：点开显示二维码，点别处收起。 */
$('qq-toggle').addEventListener('click', () => $('qq-pop').classList.toggle('hidden'));
document.addEventListener('click', (event) => {
  const pop = $('qq-pop');
  if (pop.classList.contains('hidden')) return;
  if (event.target.closest('#qq-pop') || event.target.closest('#qq-toggle')) return;
  pop.classList.add('hidden');
});

// ---------- 左边的主菜单 + 页面切换 ----------
//
// 以前是一整页从上滑到底，现在是「左边点菜单、右边换页面」：
// 每个 section.panel 就是一个页面，同时只显示一个。
// 顺序按「每天真正会看的先后」排：先看今天要做什么，再看数据，最后是资料类的。
// 导轨上的图标全是自绘的 24×24 线性图标：用 currentColor 描边，
// 所以跟着主题走，切到浅色主题不会变成一团黑，也不用额外引图标库。
const NAV_ICONS = {
  overview: '<path d="M3.5 17.2 8 11.2l3.5 3.5L16 7.6l4.5 5"/><path d="M3.5 20.4h17"/>',
  target:
    '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="3.9"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  plan: '<rect x="4.5" y="3.6" width="15" height="16.8" rx="2.4"/><path d="M9 3.6V6h6V3.6"/><path d="M8.5 12h7M8.5 16h4.5"/>',
  team: '<circle cx="9" cy="8.4" r="3.1"/><circle cx="17" cy="9.6" r="2.2"/><path d="M3.4 19.4c0-3 2.6-4.6 5.6-4.6s5.6 1.6 5.6 4.6"/><path d="M15.7 19.4c0-2 1.4-3.3 3.2-3.3"/>',
  schedule:
    '<rect x="3.6" y="5" width="16.8" height="15.4" rx="2.4"/><path d="M3.6 9.8h16.8"/><path d="M8 3.4v3.2M16 3.4v3.2"/><circle cx="12" cy="15" r="1.1" fill="currentColor" stroke="none"/>',
  review: '<path d="M3.9 12a8.1 8.1 0 1 0 2.5-5.8"/><path d="M3.9 4.6v5.1h5.1"/>',
  makeup: '<path d="M4 6.4h10M4 11.4h10M4 16.4h6"/><path d="M16.8 13.4v6.2M13.7 16.5h6.2"/>',
  problems:
    '<path d="M4 5.6A2.6 2.6 0 0 1 6.6 3H20v14.6H6.6A2.6 2.6 0 0 0 4 20.2z"/><path d="M4 20.2A2.6 2.6 0 0 1 6.6 17.6H20V21H6.6A2.6 2.6 0 0 1 4 20.2z"/>',
  contests:
    '<path d="M7.6 3.6h8.8v5.2a4.4 4.4 0 0 1-8.8 0z"/><path d="M7.6 5.4H4.7a2.6 2.6 0 0 0 2.9 4.2M16.4 5.4h2.9a2.6 2.6 0 0 1-2.9 4.2"/><path d="M12 13.3v3.4M9.2 20.4h5.6M10.2 16.7h3.6"/>',
  mashup:
    '<path d="M10 3.6a2 2 0 0 1 4 0v.9h3.4a1.5 1.5 0 0 1 1.5 1.5v3.4h.9a2 2 0 0 1 0 4h-.9v3.4a1.5 1.5 0 0 1-1.5 1.5H14v-.9a2 2 0 0 0-4 0v.9H6.6a1.5 1.5 0 0 1-1.5-1.5V14h-.9a2 2 0 0 1 0-4h.9V6a1.5 1.5 0 0 1 1.5-1.5H10z"/>',
  lists: '<path d="M9.2 3.6h5.6l-.9 5.9 2.9 2.9H7.2l2.9-2.9z"/><path d="M12 12.4v8.1"/>',
  tags: '<circle cx="12" cy="12" r="8.4"/><path d="M15.4 8.6 13.2 13.2 8.6 15.4l2.2-4.6z"/>',
  growth:
    '<path d="M12 20.5v-6.1"/><path d="M12 14.4c0-3.2-2.2-5.4-6.4-5.4 0 3.2 2.2 5.4 6.4 5.4z"/><path d="M12 14.4c0-3.2 2.2-5.4 6.4-5.4 0 3.2-2.2 5.4-6.4 5.4z"/>',
  records:
    '<path d="M6 3.6h7.4L19 9.2V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V5.1a1.5 1.5 0 0 1 1-1.5z"/><path d="M13.4 3.6v5.6H19"/><path d="M8.5 13h7M8.5 16.6h4"/>',
  heatmap:
    '<rect x="3.6" y="3.6" width="7" height="7" rx="1.8"/><rect x="13.4" y="3.6" width="7" height="7" rx="1.8"/><rect x="3.6" y="13.4" width="7" height="7" rx="1.8"/><rect x="13.4" y="13.4" width="7" height="7" rx="1.8"/>',
  calendar: '<path d="M6.5 20.8V3.6"/><path d="M6.5 4.4h11.1l-2.1 4.1 2.1 4.1H6.5"/>',
  vp: '<rect x="3.4" y="5.4" width="17.2" height="11.8" rx="2.2"/><path d="M10.4 8.8v4.4M13.6 8.8 12 11.6l-1.6-2.8M9 17.2l-1.2 3M15 17.2l1.2 3M12 17.2v3.2"/>',
  prep: '<path d="M6.4 20.8V3.8"/><path d="M6.4 4.6h11.2l-2.4 4.4 2.4 4.4H6.4"/><circle cx="6.4" cy="21" r="0.6" fill="currentColor" stroke="none"/>',
  virtual:
    '<circle cx="12" cy="13.6" r="7.1"/><path d="M12 9.9v3.8l2.4 1.5"/><path d="M9.4 3.3h5.2"/><path d="M12 3.3v3.2"/><path d="M18.9 5.7l1.4-1.4"/>',
  platforms:
    '<circle cx="12" cy="12" r="2.7"/><path d="M12 3.3v3.3M12 17.4v3.3M3.3 12h3.3M17.4 12h3.3M5.9 5.9l2.3 2.3M15.8 15.8l2.3 2.3M18.1 5.9l-2.3 2.3M8.2 15.8l-2.3 2.3"/>',
  help: '<circle cx="12" cy="12" r="8.4"/><path d="M9.7 9.4a2.4 2.4 0 1 1 3.3 2.3c-.7.3-1 .8-1 1.6v.3"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  settings:
    '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.9v2.3M12 18.8v2.3M4 7.5l2 1.2M18 15.3l2 1.2M4 16.5l2-1.2M18 8.7l2-1.2"/>',
};

/** 把一个图标名变成可以直接塞进 innerHTML 的 SVG。 */
function navIcon(name) {
  const body = NAV_ICONS[name] ?? NAV_ICONS.overview;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const NAV_ITEMS = [
  { id: 'panel-overview', label: '当前水平', icon: 'overview' },
  { id: 'panel-target', label: '目标设置', icon: 'target', group: '训练' },
  { id: 'panel-plan', label: '训练计划', icon: 'plan' },
  { id: 'panel-team', label: '团队训练', icon: 'team' },
  { id: 'panel-schedule', label: '训练日程', icon: 'schedule' },
  { id: 'panel-prep', label: '备赛计划', icon: 'prep' },
  { id: 'panel-review', label: '补题队列', icon: 'review' },
  { id: 'panel-makeup', label: '待补题', icon: 'makeup' },
  { id: 'panel-problems', label: '题库', icon: 'problems' },
  { id: 'panel-contests', label: '历年比赛', icon: 'contests' },
  { id: 'panel-mashup', label: '拼好题', icon: 'mashup' },
  { id: 'panel-lists', label: '我的题单', icon: 'lists' },
  { id: 'panel-tags', label: '能力画像', icon: 'tags', group: '数据' },
  { id: 'panel-growth', label: '成长', icon: 'growth' },
  { id: 'panel-records', label: '做题记录', icon: 'records' },
  { id: 'panel-heatmap', label: '活动记录', icon: 'heatmap' },
  { id: 'panel-calendar', label: '比赛日历', icon: 'calendar', group: '其他' },
  { id: 'panel-vp', label: 'VP 查询', icon: 'vp' },
  { id: 'panel-virtual', label: '虚拟参赛', icon: 'virtual' },
  { id: 'panel-platforms', label: '平台数据', icon: 'platforms' },
  { id: 'panel-help', label: '帮助', icon: 'help' },
  { id: 'panel-settings', label: '设置', icon: 'settings' },
];

const VIEW_IDS = NAV_ITEMS.map((item) => item.id);

/** 画左边那条导轨：图标 + 一行小字，悬停还给一个完整的名字。 */
function renderSideNav() {
  const nav = $('side-nav');
  if (!nav) return;
  nav.innerHTML = NAV_ITEMS.map(
    (item) => `<button type="button" class="side-item" data-view="${item.id}" title="${escapeHtml(item.label)}">
      <span class="ico">${navIcon(item.icon)}</span><span class="lbl">${escapeHtml(item.label)}</span>
    </button>`,
  ).join('');
}

/** 切到某个页面：把其它页面藏起来，菜单高亮跟上，地址栏的 hash 也同步。 */
function showView(id, { save = true } = {}) {
  if (!VIEW_IDS.includes(id)) return;
  state.view = id;
  for (const viewId of VIEW_IDS) {
    const panel = $(viewId);
    if (panel) panel.classList.toggle('hidden', viewId !== id);
  }
  for (const button of document.querySelectorAll('#side-nav .side-item')) {
    button.classList.toggle('active', button.dataset.view === id);
  }
  renderTopbar();
  $('main')?.scrollTo?.({ top: 0 });
  window.scrollTo({ top: 0 });
  if (save) {
    history.replaceState(null, '', `#/${id.replace('panel-', '')}`);
  }
}

/** 某个页面拿到数据了：如果它正开着就重画一下（顺带把菜单项放出来）。 */
function markViewReady(id) {
  state.readyView.add(id);
  if (state.view === id) showView(id, { save: false });
}

// ---------- 顶栏：当前页名字 + 目标爬升轨道 ----------
// 四站：1600 / 1800 / 2100 / 2400。当前分落在轨道上，一眼看出离下一站还差多少。

const CLIMB_STATIONS = [1600, 1800, 2100, 2400];
const CLIMB_LO = 1200;
const CLIMB_HI = 2600;

function climbPercent(value) {
  return Math.max(0, Math.min(100, ((value - CLIMB_LO) / (CLIMB_HI - CLIMB_LO)) * 100));
}

function renderTopbar() {
  const titleBox = $('tb-title');
  if (titleBox) {
    const item = NAV_ITEMS.find((entry) => entry.id === state.view);
    titleBox.textContent = item ? item.label : 'ACM 训练台';
  }

  const box = $('tb-goal');
  if (!box) return;

  const current = Number(state.rating);
  if (!Number.isFinite(current) || current <= 0) {
    box.innerHTML =
      '<div class="climb-next" style="text-align:right">加载账号数据后，这里会显示你的爬升轨道。</div>';
    return;
  }

  const target = Number(state.target) || null;
  const nextStation = CLIMB_STATIONS.find((value) => value > current) ?? null;
  const markPct = climbPercent(current).toFixed(2);

  const targetText = target
    ? target > current
      ? `目标 <b>${target}</b> 分 · 还差 ${target - current}`
      : `已达目标 <b>${target}</b> 分`
    : '还没设目标';

  const stations = CLIMB_STATIONS.map((value) => {
    const cls = ['climb-station'];
    if (value <= current) cls.push('hit');
    if (target === value) cls.push('target');
    return `<span class="${cls.join(' ')}" style="left:${climbPercent(value).toFixed(2)}%"><i></i><b>${value}</b></span>`;
  }).join('');

  box.innerHTML = `
    <div class="climb">
      <div class="climb-top">
        <span class="climb-now">${current}<small>${
          nextStation ? `分 · 距 ${nextStation} 站还差 ${nextStation - current}` : '分 · 已经翻过最后一站'
        }</small></span>
        <span class="climb-next">${targetText}</span>
      </div>
      <div class="climb-rail">
        <span class="climb-fill" style="width:${markPct}%"></span>
        ${stations}
        <span class="climb-mark" style="left:${markPct}%"></span>
      </div>
    </div>`;
}

// ---------- 平台战绩横带 ----------
// 五个平台各一格：绑了账号就显示过题数，没绑就是虚线空态，一眼看出还缺哪家。

const BAND_PLATFORMS = [
  { key: 'cf', badge: 'CF', name: 'Codeforces', color: '#ff6b6b' },
  { key: 'luogu', badge: 'LG', name: '洛谷', color: '#52c41a' },
  { key: 'atcoder', badge: 'AT', name: 'AtCoder', color: '#a98bff' },
  { key: 'leetcode', badge: 'LC', name: '力扣', color: '#ffa116' },
  { key: 'nowcoder', badge: 'NC', name: '牛客', color: '#35d6e8' },
];

/** 从已有的数据里抽一个平台的账号与过题数，没有就返回空态。 */
function platformBandEntry(key) {
  if (key === 'cf') {
    if (!state.handle || !state.user) return { account: '', count: null };
    return { account: state.handle, count: state.user.solvedCount ?? null };
  }
  const entry = state.platforms.find((row) => row.platform === key);
  if (!entry) return { account: '', count: null };
  const count = entry.stats?.['题已通过'] ?? entry.stats?.['通过题目'] ?? null;
  return { account: entry.account, count };
}

function renderPlatformBand() {
  const box = $('platform-band');
  if (!box) return;

  const rows = BAND_PLATFORMS.map((meta) => ({ meta, ...platformBandEntry(meta.key) }));
  const max = Math.max(1, ...rows.map((row) => row.count ?? 0));
  const total = rows.reduce((sum, row) => sum + (row.count ?? 0), 0);
  const bound = rows.filter((row) => row.count != null).length;

  const cells = rows
    .map(({ meta, account, count }) => {
      const empty = count == null;
      const width = empty ? 0 : Math.max(4, Math.round((count / max) * 100));
      return `<div class="pf-cell${empty ? ' empty' : ''}" style="--pf:${meta.color}">
        <div class="pf-head">
          <span class="pf-badge">${meta.badge}</span>
          <span class="pf-name">${meta.name}</span>
        </div>
        <span class="pf-account" title="${escapeHtml(account || '未绑定')}">${
          account ? escapeHtml(account) : '未绑定账号'
        }</span>
        <div class="pf-ac"><b>${empty ? '—' : count}</b><span>道</span></div>
        <div class="pf-bar"><i style="width:${width}%"></i></div>
      </div>`;
    })
    .join('');

  box.innerHTML = `<div class="band-head">
      <span>平台战绩</span>
      <em>已绑定 ${bound}/5 · 合计 ${total} 道</em>
    </div>${cells}`;
}

// ---------- 过题分布饼图 ----------
// 和上面那条横带吃同一份数据，只是换个看法：谁是大头、谁还没接进来，一眼看出来。

function renderOjPie() {
  const box = $('oj-pie');
  if (!box) return;

  const rows = BAND_PLATFORMS.map((meta) => ({ meta, ...platformBandEntry(meta.key) }));
  const bound = rows.filter((row) => row.count != null);
  const total = bound.reduce((sum, row) => sum + row.count, 0);

  if (!bound.length || total <= 0) {
    box.innerHTML = `<div class="band-head"><span>过题分布</span><em>暂无数据</em></div>
      <div class="oj-empty">在「设置」里填上各个平台的 ID，这里就会画出过题分布。</div>`;
    return;
  }

  // 圆环用 stroke-dasharray 画：周长按 2πr 算，每段给「弧长 + 剩下的空白」，
  // 再用 dashoffset 把它推到该在的位置。比手写弧线 path 省事，也不用管大弧标志位。
  const R = 60;
  const SW = 26;
  const CX = 80;
  const CY = 80;
  const CIRC = 2 * Math.PI * R;

  // 从大头开始排：弧和右边的图例顺序一致，读起来才不用来回找
  const sorted = [...bound].sort((a, b) => b.count - a.count);
  let acc = 0;
  const arcs = sorted
    .map(({ meta, count }) => {
      const len = (count / total) * CIRC;
      const arc = `<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${meta.color}"
        stroke-width="${SW}" stroke-dasharray="${len} ${CIRC - len}" stroke-dashoffset="${-acc}"
        transform="rotate(-90 ${CX} ${CY})"><title>${meta.name} ${count} 道 · ${pctText(
        count,
        total,
      )}</title></circle>`;
      acc += len;
      return arc;
    })
    .join('');

  const legend = [...sorted, ...rows.filter((row) => row.count == null)]
    .map(({ meta, count }) => {
      const off = count == null;
      return `<li class="oj-leg${off ? ' off' : ''}" style="--pf:${meta.color}">
          <span class="oj-dot"></span>
          <span class="oj-name">${meta.name}</span>
          <b class="oj-num">${off ? '—' : count}</b>
          <span class="oj-pct">${off ? '未绑定' : pctText(count, total)}</span>
        </li>`;
    })
    .join('');

  box.innerHTML = `
    <div class="band-head">
      <span>过题分布</span>
      <em>已绑定 ${bound.length}/5 · 合计 ${total} 道</em>
    </div>
    <div class="oj-body">
      <div class="oj-chart">
        <svg viewBox="0 0 160 160" role="img" aria-label="各平台过题数占比">${arcs}</svg>
        <div class="oj-center"><b>${total}</b><span>道</span></div>
      </div>
      <ul class="oj-legend">${legend}</ul>
    </div>`;
}

/** 占比：小道数也要看得出差别，统一保留一位小数。 */
function pctText(count, total) {
  if (!total) return '0%';
  return `${((count / total) * 100).toFixed(1)}%`;
}

// ---------- 总览页右栏：今日进度 / 本周 / 补题 / 赛程 ----------

/** 今天这一张卡的数据，今日卡片和右栏的进度环共用一份，免得两个地方算得不一样。 */
function todaySnapshot() {
  if (!state.planData || !state.schedule) return null;
  const now = new Date();
  return todayOverview({
    problems: state.planProblems,
    weekly: state.weekly,
    restDays: state.restDays,
    dayOff: state.dayOff,
    startDate: state.planStart ?? now,
    today: now,
    doneKeys: state.done,
    // 用日历那条带钉子的时间线：保证今日卡片和赛程日历看到的是同一份「今天」
    timeline: state.schedule,
  });
}

function renderRailProgress() {
  const box = $('rail-progress');
  if (!box) return;
  const snap = todaySnapshot();
  if (!snap || !snap.todayProblems.length) {
    box.innerHTML =
      '<h4>今日进度</h4><p class="rail-empty">今天没有安排题目。先在「目标设置」里生成一份训练计划。</p>';
    return;
  }
  const total = snap.todayProblems.length;
  const done = snap.todayDone;
  const pct = total ? done / total : 0;
  const circumference = 2 * Math.PI * 50;
  box.innerHTML = `<h4>今日进度 <em>${done}/${total} 题</em></h4>
    <div class="ring">
      <svg viewBox="0 0 116 116">
        <circle cx="58" cy="58" r="50" fill="none" stroke="var(--bg-track)" stroke-width="9" />
        <circle cx="58" cy="58" r="50" fill="none" stroke="var(--accent)" stroke-width="9"
          stroke-linecap="round" stroke-dasharray="${circumference.toFixed(1)}"
          stroke-dashoffset="${(circumference * (1 - pct)).toFixed(1)}" />
      </svg>
      <div class="ring-val"><b>${Math.round(pct * 100)}%</b><span>${done}/${total} 题</span></div>
    </div>`;
}

function renderRailWeek() {
  const box = $('rail-week');
  if (!box) return;
  const solved = state.activity?.solved;
  if (!solved) {
    box.innerHTML = '<h4>本周训练量</h4><p class="rail-empty">活动数据还没拉回来。</p>';
    return;
  }
  const today = new Date();
  const days = [];
  for (let back = 6; back >= 0; back -= 1) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const key = dateKey(day);
    days.push({ key, label: '日一二三四五六'[day.getDay()], count: solved[key] ?? 0, today: back === 0 });
  }
  const max = Math.max(1, ...days.map((day) => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  box.innerHTML = `<h4>本周训练量 <em>${total} 题</em></h4>
    <div class="rail-week">${days
      .map(
        (day) => `<div class="d${day.today ? ' today' : ''}" title="${day.key} · ${day.count} 题">
          <span class="n">${day.count || ''}</span>
          <div class="b" style="height:${day.count ? Math.max(6, Math.round((day.count / max) * 40)) : 3}px"></div>
          <span class="n">${day.label}</span>
        </div>`,
      )
      .join('')}</div>`;
}

function renderRailReview() {
  const box = $('rail-review');
  if (!box) return;
  const items = (state.review ?? []).slice(0, 4);
  if (!items.length) {
    box.innerHTML = '<h4>补题队列</h4><p class="rail-empty">队列是空的，没有欠着的题。</p>';
    return;
  }
  box.innerHTML = `<h4>补题队列 <em>${state.review.length} 道</em></h4>
    <div class="rail-list">${items
      .map(
        (item) => `<div class="rail-item">
          <span class="code">${escapeHtml(`${item.contestId}${item.index}`)}</span>
          <span class="nm" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
          <span class="meta">${item.rating ?? '?'}</span>
        </div>`,
      )
      .join('')}</div>`;
}

function renderRailContests() {
  const box = $('rail-contests');
  if (!box) return;
  const upcoming = (state.calendarData?.upcoming ?? []).slice(0, 3);
  if (!upcoming.length) {
    box.innerHTML = '<h4>接下来</h4><p class="rail-empty">还没拿到赛程，去「比赛日历」看看。</p>';
    return;
  }
  box.innerHTML = `<h4>接下来 <em>${SOURCE_LABELS[upcoming[0].source ?? 'cf'] ?? ''}</em></h4>
    <div class="rail-list">${upcoming
      .map(
        (contest) => `<div class="rail-item">
          <span class="code">${escapeHtml((SOURCE_LABELS[contest.source ?? 'cf'] ?? '').slice(0, 2))}</span>
          <span class="nm" title="${escapeHtml(contest.name)}">${escapeHtml(contest.name)}</span>
          <span class="meta">${countdownText(contest.startTime, contest.durationSeconds ?? 7200)}</span>
        </div>`,
      )
      .join('')}</div>`;
}

function renderCockpitRail() {
  renderRailProgress();
  renderRailWeek();
  renderRailReview();
  renderRailContests();
}

$('side-nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-view]');
  if (!button) return;
  showView(button.dataset.view);
  // 题库页第一次打开时才去取数据：一万六千道题，没必要开机就查一遍
  if (button.dataset.view === 'panel-problems' && !bankState.loaded) loadProblems();
  if (button.dataset.view === 'panel-contests' && !contestState.loaded) loadContests();
  // 拼好题第一次进来就先拼一套，不用先点按钮
  if (button.dataset.view === 'panel-mashup' && !mashupData) rollMashup();
  if (button.dataset.view === 'panel-lists') loadLists();
  // 待补题第一次进来先拉一次列表
  if (button.dataset.view === 'panel-makeup' && !state.makeup.loaded) loadMakeup();
  // 团队页第一次进来先拉一次队伍列表，省得看到空页面
  if (button.dataset.view === 'panel-team' && !state.team.loaded) loadTeams();
  // 备赛页第一次进来先拉比赛清单和上次的方案
  if (button.dataset.view === 'panel-prep' && !state.prep.loaded) loadPrep();
});

window.addEventListener('hashchange', () => {
  const id = `panel-${location.hash.replace(/^#\/?/, '')}`;
  if (VIEW_IDS.includes(id) && id !== state.view) showView(id, { save: false });
});

// ---------- 设置：模块显示 ----------

const MODULE_META = [
  { id: 'panel-overview', label: '当前水平' },
  { id: 'panel-target', label: '目标设置' },
  { id: 'panel-plan', label: '训练计划' },
  { id: 'panel-team', label: '团队训练' },
  { id: 'panel-schedule', label: '训练日程' },
  { id: 'panel-prep', label: '备赛计划' },
  { id: 'panel-calendar', label: '比赛日历' },
  { id: 'panel-vp', label: 'VP 查询' },
  { id: 'panel-virtual', label: '虚拟参赛' },
  { id: 'panel-heatmap', label: '活动记录' },
  { id: 'panel-platforms', label: '平台数据' },
  { id: 'panel-records', label: '做题记录' },
  { id: 'panel-review', label: '补题队列' },
  { id: 'panel-makeup', label: '待补题' },
  { id: 'panel-growth', label: '成长' },
  { id: 'panel-tags', label: '能力画像' },
  { id: 'panel-problems', label: '题库' },
  { id: 'panel-contests', label: '历年比赛' },
  { id: 'panel-mashup', label: '拼好题' },
  { id: 'panel-lists', label: '我的题单' },
  { id: 'panel-help', label: '帮助' },
];

function renderModuleList() {
  $('module-list').innerHTML = MODULE_META.map(({ id, label }) => {
    const on = !state.hiddenModules.includes(id);
    return `<label class="module-item ${on ? '' : 'off'}">
      <input type="checkbox" data-module="${id}" ${on ? 'checked' : ''} />
      <span>${label}</span>
    </label>`;
  }).join('');
}

function applyModuleVisibility() {
  for (const { id } of MODULE_META) {
    const hidden = state.hiddenModules.includes(id);
    $(id)?.classList.toggle('module-hidden', hidden);
    // 左边菜单里对应那一项也一起藏掉
    document
      .querySelector(`#side-nav .side-item[data-view="${id}"]`)
      ?.classList.toggle('module-hidden', hidden);
  }
  // 当前正开着的那页被关掉了，就退回「当前水平」
  if (state.hiddenModules.includes(state.view)) showView('panel-overview', { save: false });
}

$('module-list').addEventListener('change', (event) => {
  const input = event.target.closest('[data-module]');
  if (!input) return;
  const id = input.dataset.module;
  state.hiddenModules = input.checked
    ? state.hiddenModules.filter((value) => value !== id)
    : [...new Set([...state.hiddenModules, id])];
  // 只更新这一项的外观，不重建整个列表——重建会把 DOM 换掉，
  // 连续操作时手里的元素就失效了
  input.closest('.module-item')?.classList.toggle('off', !input.checked);
  applyModuleVisibility();
  saveSettings({ hiddenModules: state.hiddenModules });
});

// ---------- 设置：其他平台 ----------

async function loadPlatforms() {
  try {
    // 只拉当前账号自己的平台战绩（+ 没标归属的旧全局行），多账号不串号
    const q = state.handle ? `?handle=${encodeURIComponent(state.handle)}` : '';
    const { platforms, luoguCatalog } = await getJson(`/api/platforms${q}`);
    state.platforms = platforms ?? [];
    state.luoguCatalog = luoguCatalog ?? state.luoguCatalog;
    renderLuoguCatalogHint();
    renderLuoguInPlanHint();
    refreshLuoguKeys();
    renderPlatformCards();
    renderPlatformBand();
    renderOjPie();
  } catch {
    /* 读不到就先不显示 */
  }
}

  const PLATFORM_LABELS = { nowcoder: '牛客', luogu: '洛谷', atcoder: 'AtCoder' };
const STAT_ORDER = ['题已通过', '题已挑战', '次提交', 'Rating', 'Rating排名'];

// 洛谷官方的难度配色，共 9 档（0-8），和主页「难度统计」的颜色一一对应。
// 第 5 档「提高」是青绿色，是洛谷后加的档位，之前的版本漏了它。
const LUOGU_COLORS = {
  0: '#bfbfbf',
  1: '#fe4c61',
  2: '#f39c11',
  3: '#ffc116',
  4: '#52c41a',
  5: '#13c2c2',
  6: '#3498db',
  7: '#9d3dcf',
  8: '#0e1d69',
};
const LUOGU_SHORT = {
  0: '未评定',
  1: '入门',
  2: '普及−',
  3: '普及',
  4: '普及+/提高−',
  5: '提高',
  6: '提高+/省选−',
  7: '省选/NOI−',
  8: 'NOI/CTSC',
};

  /** 从已同步的平台数据里取出洛谷镜像的 CF 题号。 */
  function refreshLuoguKeys() {
    const luogu = state.platforms.find((entry) => entry.platform === 'luogu');
    state.luoguKeys = new Set(luogu?.extra?.cfProblems ?? []);
  }

/** 平台数据面板：每同步一个平台就多一张卡片，洛谷额外画难度分布图。 */
function renderPlatformCards() {
  // QOJ 抓不了战绩（用户数据要登录），但绑定了就放一张快捷入口卡片
  const qojCard = state.bindings?.qoj
    ? `<div class="platform-card qoj-card">
        <h4>QOJ</h4>
        <div class="who">${escapeHtml(state.bindings.qoj)} · 绑定的用户名</div>
        <div class="platform-stats">
          <div class="platform-stat"><b>—</b>数据要登录</div>
        </div>
        <p class="hint">QOJ 不公开用户统计，点下面的链接去主页看通过数与提交记录。</p>
        <p><a class="btn tiny" href="https://qoj.ac/user/profile/${encodeURIComponent(state.bindings.qoj)}"
           target="_blank" rel="noreferrer">打开 QOJ 主页</a></p>
      </div>`
    : '';
  if (!state.platforms.length) {
    // 没同步过就别把这个面板摆出来，免得空占一块
    $('platform-charts').innerHTML =
      qojCard ||
      '<p class="subtle">还没有同步任何平台。到「设置」里填入洛谷或牛客的用户 ID，点同步即可。</p>';
    return;
  }
  markViewReady('panel-platforms');
  $('platform-charts').innerHTML =
    qojCard +
    state.platforms
    .map((entry) => {
      const keys = [
        ...STAT_ORDER.filter((key) => key in entry.stats),
        ...Object.keys(entry.stats).filter((key) => !STAT_ORDER.includes(key)),
      ];
      const stats = keys
        .map((key) => `<div class="platform-stat"><b>${entry.stats[key]}</b>${key}</div>`)
        .join('');
      const who = `${escapeHtml(entry.nickname ?? '')} · ID ${entry.account} · 同步于 ${new Date(entry.fetchedAt).toLocaleString(intlLocale)}`;
      return `<div class="platform-card">
        <h4>${PLATFORM_LABELS[entry.platform] ?? entry.platform}</h4>
        <div class="who">${who}</div>
        <div class="platform-stats">${stats}</div>
        ${renderLuoguChart(entry)}
      </div>`;
    })
    .join('');
}

/** 洛谷难度分布柱状图。 */
function renderLuoguChart(entry) {
  const difficulty = entry.extra?.difficulty;
  if (!difficulty) return '';

  const rows = Object.entries(difficulty).sort((a, b) => Number(a[0]) - Number(b[0]));
  const max = Math.max(1, ...rows.map(([, count]) => count));
  const total = rows.reduce((sum, [, count]) => sum + count, 0);
  const hard = rows
    .filter(([level]) => Number(level) >= 5)
    .reduce((sum, [, count]) => sum + count, 0);

  const columns = rows
    .map(([level, count]) => {
      const height = Math.max(6, Math.round((count / max) * 168));
      const color = LUOGU_COLORS[level] ?? '#8c8c8c';
      const name = LUOGU_SHORT[level] ?? `难度 ${level}`;
      return `<div class="chart-col">
        <span class="chart-value">${count}</span>
        <div class="chart-bar" style="height:${height}px;background:${color}" title="${name} · ${count} 题"></div>
        <span class="chart-label">${escapeHtml(name)}</span>
      </div>`;
    })
    .join('');

  const percent = total ? Math.round((hard / total) * 100) : 0;
  return `<div class="chart-title">洛谷难度分布</div>
    <div class="luogu-chart">${columns}</div>
    <p class="subtle" style="margin-top:12px">
      共 ${total} 题，其中提高+/省选− 及以上 ${hard} 题，占 ${percent}%。
    </p>`;
}

/** 两个平台的同步按钮走同一套逻辑。 */
function bindPlatformSync({ platform, inputId, hintId, buttonId, label, settingsKey }) {
  $(buttonId).addEventListener('click', async () => {
    const account = $(inputId).value.trim();
    const hint = $(hintId);
    const button = $(buttonId);

    if (!account) {
      hint.textContent = `先填${label}用户 ID 再同步。`;
      hint.classList.add('error');
      return;
    }

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = '同步中…';
    hint.classList.remove('error');
    hint.textContent = '正在抓取，只请求一次…';

    try {
      const data = await postJson('/api/platforms/sync', {
        platform,
        account,
        handle: state.handle ?? undefined,
      });
      state.platforms = data.platforms;
      refreshLuoguKeys();
      renderPlatformCards();
      applyLuoguMarks();
      saveSettings({ [settingsKey]: account });
      hint.textContent = `同步成功：已通过 ${data.result.solved ?? '?'} 题。`;
    } catch (error) {
      hint.textContent = error.message;
      hint.classList.add('error');
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });
}

bindPlatformSync({
  platform: 'nowcoder',
  inputId: 'nowcoder-input',
  hintId: 'nowcoder-hint',
  buttonId: 'nowcoder-sync',
  label: '牛客',
  settingsKey: 'nowcoderUid',
});

bindPlatformSync({
  platform: 'luogu',
  inputId: 'luogu-input',
  hintId: 'luogu-hint',
  buttonId: 'luogu-sync',
  label: '洛谷',
  settingsKey: 'luoguUid',
});

// ---------- QOJ 绑定 ----------
// QOJ 的用户数据（通过数、提交）要登录才能看，抓不了战绩；
// 绑定一个用户名的意义是「平台数据」里给你一张直达主页的卡片，别每次都搜。

function renderQojHint() {
  const hint = $('qoj-hint');
  if (!hint) return;
  const bound = state.bindings?.qoj;
  hint.innerHTML = bound
    ? `已绑定 <b>${escapeHtml(bound)}</b> —— 主页：https://qoj.ac/user/profile/${escapeHtml(bound)}。QOJ 数据要登录，程序抓不了战绩，这张绑定只是个快捷入口。`
    : 'QOJ 用户名在个人主页地址栏里：qoj.ac/user/profile/<b>用户名</b>。QOJ 的用户数据（通过题数等）要登录才能访问，抓不了——绑定后会在「平台数据」里放一个直达主页的卡片。';
}

$('qoj-save')?.addEventListener('click', () => {
  const value = $('qoj-input').value.trim();
  saveSettings({ qojUid: value });
  state.bindings = { ...(state.bindings ?? {}), qoj: value || null };
  renderQojHint();
  renderPlatformCards();
  const hint = $('qoj-hint');
  if (hint) {
    hint.classList.add('ok');
    setTimeout(() => hint.classList.remove('ok'), 1500);
  }
});

// ---------- 洛谷题库 ----------
// 练习页只能告诉我「你做过哪些题」，题目本身（难度、标签、通过人数）得从题目列表页抓。
// 这一步按难度档等距抽页，抓完进本地库，训练计划靠它排除做过的洛谷题。

/** 上次抓洛谷题库的结果，直接显示在设置里，不用重新点一遍才知道抓到什么。 */
function renderLuoguCatalogHint() {
  const hint = $('luogu-catalog-hint');
  if (!hint) return;
  const info = state.luoguCatalog;
  if (!info?.count) {
    hint.textContent = '还没抓过洛谷题库。';
    hint.classList.remove('error');
    return;
  }
  // 按难度档列：哪一档抓了多少道、哪一档还没抓
  const levelRows = Object.entries(info.levels ?? {})
    .map(([level, row]) => ({ level: Number(level), ...row }))
    .sort((a, b) => a.level - b.level);
  const levelsZh = levelRows.map(
    (row) => `${row.label} ${row.taken ?? 0} 题${row.failed ? `（${row.failed} 页没抓到）` : ''}`,
  );
  const levelsEn = levelRows.map(
    (row) =>
      `${translate(row.label)}: ${row.taken ?? 0} problems${row.failed ? ` (${row.failed} pages failed to fetch)` : ''}`,
  );
  const fetchedAt = new Date(info.updatedAt).toLocaleString(intlLocale);
  hint.textContent = ui(
    `题库共 ${info.count} 道，最近一次抓于 ${fetchedAt}。` +
      (levelsZh.length ? ` 各档：${levelsZh.join('、')}。` : ''),
    `Problem bank: ${info.count} problems; last fetched ${fetchedAt}.` +
      (levelsEn.length ? ` Tiers: ${levelsEn.join('; ')}.` : ''),
  );
}

$('luogu-catalog').addEventListener('click', async () => {
  const button = $('luogu-catalog');
  const hint = $('luogu-catalog-hint');
  const levels = $('luogu-levels').value
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n));
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = '抓取中…';
  hint.classList.remove('error');
  hint.textContent = `正在按难度档抽页（${levels.length} 档，每档 8 页），大约 ${
    levels.length * 9
  } 个请求、${Math.round((levels.length * 9 * 1.7) / 60)} 分钟左右…`;

  try {
    const data = await postJson('/api/luogu/catalog', {
      handle: state.handle,
      levels,
      // 单次请求上限跟着档数走：每档最多 9 页 + 第 1 页重复算一次，留点余量
      budget: Math.min(200, levels.length * 11 + 5),
    });
    state.luoguCatalog = data.catalog ?? null;
    renderLuoguCatalogHint();
    renderLuoguInPlanHint();
    const marked = data.solvedMarked?.inserted;
    if (marked) {
      hint.textContent += ` 另外认出了 ${marked} 道你做过的题。`;
    }
  } catch (error) {
    hint.textContent = error.message;
    hint.classList.add('error');
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
});

// ---------- AtCoder：题库 + 提交记录（决定训练计划里有没有 AtCoder 题） ----------

/**
 * AtCoder 的同步和牛客/洛谷不一样：它既要抓题库，也要抓提交记录，
 * 而且记录是挂在当前这个 Codeforces 账号下面的（计划和进度都按这个号存）。
 */
$('atcoder-sync').addEventListener('click', async () => {
  const account = $('atcoder-input').value.trim();
  const hint = $('atcoder-hint');
  const button = $('atcoder-sync');

  if (!account) {
    hint.textContent = '先填 AtCoder 用户名再同步。';
    hint.classList.add('error');
    return;
  }
  if (!state.handle) {
    hint.textContent = '先在上面填 Codeforces 用户名——AtCoder 的记录要挂在这个账号下面。';
    hint.classList.add('error');
    return;
  }

  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = '同步中…';
  hint.classList.remove('error');
  hint.textContent = '正在抓题库和提交记录，第一次会慢一点…';

  try {
    const data = await postJson('/api/atcoder/sync', {
      account,
      handle: state.handle,
      force: true,
    });
    state.platforms = data.platforms ?? state.platforms;
    state.atcoderUid = account;
    renderPlatformCards();
    saveSettings({ atcoderUid: account });
    const added = data.submissions?.added ?? 0;
    const local = data.result?.localSolved;
    hint.textContent =
      `同步成功：题库 ${data.catalog?.count ?? '?'} 道题，这次写入 ${added} 条提交记录，` +
      `AtCoder 累计通过 ${data.result?.solved ?? '?'} 道` +
      (local != null
        ? `；其中 ${local} 道在本地题库里（只有这部分能排进计划）。`
        : '。');
    // 记录变了，把计划重新拉一次：做过的题会自动打勾、也不会再推荐
    if (state.planData) generatePlan(false, { scroll: false });
  } catch (error) {
    hint.textContent = error.message;
    hint.classList.add('error');
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
});

/**
 * 「题目来源」那三个勾选框：改了要重新出计划。
 * 计划指纹里带了这三项，服务端会自动重挑一批题。
 * 一个都不勾等于「只用 Codeforces」，和默认行为一致。
 */

/** 份额常量要和 lib/plan.js 的 ATCODER_SHARE / LUOGU_SHARE 对得上。 */
const PLAN_PLATFORM_SHARE = { atcoder: 0.25, luogu: 0.25 };

/**
 * 按勾选情况算一遍各平台份额，写进旁边那行提示。
 * 算法必须和后端 lib/plan.js 里那段一致：CF 拿剩下的，CF 被取消时勾选的平台按比例分掉整份。
 */
function renderPlanPlatformHint() {
  const hint = $('plan-platform-hint');
  if (!hint) return;
  let at = state.atcoderInPlan ? PLAN_PLATFORM_SHARE.atcoder : 0;
  let lg = state.luoguInPlan ? PLAN_PLATFORM_SHARE.luogu : 0;
  const cf = state.cfInPlan !== false || (!at && !lg);
  const wanted = at + lg;
  if ((!cf && wanted > 0) || (cf && wanted > 1)) {
    at /= wanted;
    lg /= wanted;
  }
  const cfShare = cf ? Math.max(0, 1 - at - lg) : 0;
  const pct = (value) => `${Math.round(value * 100)}%`;
  const parts = [];
  const partsEn = [];
  if (cfShare > 0) parts.push(`Codeforces ${pct(cfShare)}`);
  if (at > 0) parts.push(`AtCoder ${pct(at)}`);
  if (lg > 0) parts.push(`洛谷 ${pct(lg)}`);
  if (cfShare > 0) partsEn.push(`Codeforces ${pct(cfShare)}`);
  if (at > 0) partsEn.push(`AtCoder ${pct(at)}`);
  if (lg > 0) partsEn.push(`Luogu ${pct(lg)}`);
  hint.textContent = ui(
    `当前份额：${parts.join(' · ')}（按题量算；AtCoder / 洛谷的题每天最多一道）。`,
    `Current share: ${partsEn.join(' · ')} (by problem volume; at most one AtCoder and one Luogu problem per day).`,
  );
}

function bindPlanPlatformToggle(id, key) {
  const box = $(id);
  if (!box) return;
  box.addEventListener('change', () => {
    const on = box.checked;
    state[key] = on;
    saveSettings({ [key]: on });
    renderPlanPlatformHint();
    renderLuoguInPlanHint();
    if (key === 'atcoderInPlan' && on && !state.atcoderUid) {
      $('atcoder-hint').textContent = '填上 AtCoder 用户名并同步一次，题单里才会有 AtCoder 的题。';
    }
    if (state.handle && state.target) generatePlan(false, { scroll: false });
  });
}

bindPlanPlatformToggle('cf-in-plan', 'cfInPlan');
bindPlanPlatformToggle('atcoder-in-plan', 'atcoderInPlan');
bindPlanPlatformToggle('luogu-in-plan', 'luoguInPlan');

/** 「加入洛谷题」旁边那行小字：题库抓了没有、抓了多少。 */
function renderLuoguInPlanHint() {
  const hint = $('luogu-in-plan-hint');
  if (!hint) return;
  const count = state.luoguCatalog?.count ?? 0;
  hint.textContent = count
    ? `洛谷题库已有 ${count} 道题，勾上就会按份额进题单（每天最多一道）。`
    : '洛谷题进题单之前，先到下面「洛谷」那里抓一次题库（约 1 分钟）。';
}

  /** 洛谷同步后，重新渲染计划，把「洛谷做过」的标记刷出来。 */
  function applyLuoguMarks() {
    if (state.planData) renderPlan(state.planData);
    if (state.schedule) renderDayDetail();
  }

  // ---------- 设置：水平评估的排除区间 ----------
  // 签到题会把某些标签的分位数拖低（做过的贪心里大半是签到题），
  // 所以允许忽略比当前 rating 低一段的题。默认 400。

  $('floor-gap-save').addEventListener('click', async () => {
    const hint = $('floor-gap-hint');
    const value = Number($('floor-gap-input').value);
    if (!Number.isFinite(value) || value < 0 || value > 2000) {
      hint.textContent = '请填 0 到 2000 之间的数字。';
      hint.classList.add('error');
      return;
    }

    saveSettings({ floorGap: Math.round(value) });
    hint.classList.remove('error');
    hint.textContent = value === 0 ? '已关闭排除，正在重新生成计划…' : `已设为 ${value} 分，正在重新生成计划…`;

    if (state.handle) await generatePlan(false, { scroll: false });
    hint.textContent =
      value === 0
        ? '已关闭排除。所有做过的题都会计入水平评估。'
        : `已忽略低于 ${state.planData?.analysisFloor ?? '—'} 分的题（共 ${state.planData?.excludedFromAnalysis ?? 0} 道）。`;
  });

  // ---------- 设置：单个标签在题单里的占比上限 ----------
  // 一份计划里同一个专题刷太多遍，别的方向就练不到，所以给个默认 40% 的上限。

  $('tag-share-save').addEventListener('click', async () => {
    const hint = $('tag-share-hint');
    const value = Number($('tag-share-input').value);
    if (!Number.isFinite(value) || value < 10 || value > 90) {
      hint.textContent = '请填 10 到 90 之间的数字。';
      hint.classList.add('error');
      return;
    }

    saveSettings({ tagShare: Math.round(value) });
    hint.classList.remove('error');
    hint.textContent = `已设为 ${Math.round(value)}%，正在重新生成计划…`;

    if (state.handle) await generatePlan(false, { scroll: false });
    hint.textContent = `同一个标签最多占题单的 ${Math.round(value)}%；填得越低，题目越杂。`;
  });

  // ---------- 训练计划：隐藏标签 ----------
  // 有些人不想被标签剧透，只想拿到题单自己判断。开着的时候连「重点补强」
  // 那行也一起换掉，否则方向信息还是漏出去了。

  $('hide-tags').addEventListener('change', () => {
    state.hideTags = $('hide-tags').checked;
    saveSettings({ hideTags: state.hideTags });
    // 计划和日程都要重画：这个开关管的是「所有训练相关的界面」
    if (state.planData) renderPlan(state.planData);
    if (state.schedule) renderSchedule();
    renderTodayCard();
  });

  // ---------- 设置：训练推题模型 ----------
  // 训练在后台进程里跑，这边只负责启动和显示进度。

  let trainingTimer = null;

  function renderTraining(info) {
    const log = $('train-log');
    const hint = $('train-hint');
    const lines = info?.training?.lines ?? [];
    log.classList.toggle('hidden', !lines.length);
    log.textContent = lines.slice(-16).join('\n');
    log.scrollTop = log.scrollHeight;

    if (info?.training?.running) {
      hint.textContent = '正在训练，可以去做别的，跑完会停。';
      hint.classList.remove('error');
      return;
    }
    if (info?.training?.error) {
      hint.textContent = `训练没跑完：${info.training.error}`;
      hint.classList.add('error');
      return;
    }
    hint.classList.remove('error');
    const model = info?.model;
    if (!model) {
      hint.textContent = `还没有训练过模型，当前存了 ${info?.samples ?? 0} 条比赛样本。`;
      return;
    }
    const auc = model.auc == null ? '—' : model.auc.toFixed(3);
    const base = model.baselineAuc == null ? '—' : model.baselineAuc.toFixed(3);
    hint.textContent =
      `样本 ${model.samples ?? '—'} 条 · 来自 ${model.contests ?? '—'} 场比赛 · ` +
      `留出集 AUC ${auc}（基线 ${base}）· ${model.active ? '已启用' : '未启用（没明显超过基线）'}`;
  }

  async function refreshTraining() {
    try {
      const info = await getJson('/api/model');
      renderTraining(info);
      if (info.training?.running && !trainingTimer) {
        trainingTimer = setInterval(refreshTraining, 3000);
      }
      if (!info.training?.running && trainingTimer) {
        clearInterval(trainingTimer);
        trainingTimer = null;
      }
      return info;
    } catch {
      return null;
    }
  }

  $('train-model').addEventListener('click', async () => {
    const hint = $('train-hint');
    const contests = Number($('train-contests-input').value);
    if (!Number.isFinite(contests) || contests < 20 || contests > 2000) {
      hint.textContent = '请填 20 到 2000 之间的数字。';
      hint.classList.add('error');
      return;
    }
    hint.classList.remove('error');
    hint.textContent = '正在启动训练…';
    try {
      const result = await postJson('/api/model/train', { contests: Math.round(contests) });
      hint.textContent = `已开始，采集 ${result.contests} 场比赛。`;
    } catch (error) {
      hint.textContent = `启动失败：${error.message}`;
      hint.classList.add('error');
      return;
    }
    trainingTimer = setInterval(refreshTraining, 3000);
    await refreshTraining();
  });

/** 启动时自动恢复上次的账号、目标分数和训练计划，不用重新输一遍。 */
async function restoreSession() {
  let settings = null;
  try {
    ({ settings } = await getJson('/api/settings'));
  } catch {
    /* 读不到就用默认外观 */
  }

  if (settings) {
    state.theme = settings.theme ?? 'dark';
    state.palette = settings.heatmapPalette ?? 'green';
    state.restDays = Array.isArray(settings.restDays) ? settings.restDays : [];
    state.dayOff = settings.dayOff ?? {};
    state.hiddenModules = Array.isArray(settings.hiddenModules) ? settings.hiddenModules : [];
    // 平台绑定按 CF 账号存：只回填当前账号自己绑的那套。
    // ⚠️ 不回退到全局旧值——那是「最后保存的人」的账号，回填等于把别人的账号
    // 展示给当前用户看（多账号串号的根因）。没绑过就显示空，绑一次即可。
    const pBindings = settings.bindings ?? {};
    state.bindings = pBindings;
    state.nowcoderUid = pBindings.nowcoder ?? null;
    $('nowcoder-input').value = pBindings.nowcoder ?? '';
    $('luogu-input').value = pBindings.luogu ?? '';
    state.atcoderUid = pBindings.atcoder ?? null;
    $('atcoder-input').value = pBindings.atcoder ?? '';
    if ($('qoj-input')) {
      $('qoj-input').value = pBindings.qoj ?? '';
      renderQojHint();
    }
    state.cfInPlan = settings.cfInPlan !== false;
    $('cf-in-plan').checked = state.cfInPlan;
    state.atcoderInPlan = Boolean(settings.atcoderInPlan);
    $('atcoder-in-plan').checked = state.atcoderInPlan;
    state.luoguInPlan = Boolean(settings.luoguInPlan);
    $('luogu-in-plan').checked = state.luoguInPlan;
    renderPlanPlatformHint();
    if (settings.floorGap !== null && settings.floorGap !== undefined) {
      $('floor-gap-input').value = settings.floorGap;
    }
    state.hideTags = Boolean(settings.hideTags);
    state.extraAxis = settings.extraAxis !== false;
    if ($('extra-axis-toggle')) $('extra-axis-toggle').checked = state.extraAxis;
    $('hide-tags').checked = state.hideTags;
    // AI 题解配置（Key 的明文拿不到，只回「配没配」和末四位）
    state.ai = {
      baseUrl: settings.aiBaseUrl ?? null,
      model: settings.aiModel ?? null,
      lang: settings.aiLang === 'python' ? 'python' : 'cpp',
      keySet: Boolean(settings.aiKeySet),
      keyHint: settings.aiKeyHint ?? null,
    };
    if ($('ai-base-input')) $('ai-base-input').value = state.ai.baseUrl ?? '';
    if ($('ai-model-input')) $('ai-model-input').value = state.ai.model ?? '';
    if ($('ai-lang-select')) $('ai-lang-select').value = state.ai.lang;
    renderAiHint();
    state.remindAt = settings.remindAt ?? null;
    state.remindLast = settings.remindLast ?? null;
    if (settings.tagShare !== null && settings.tagShare !== undefined) {
      $('tag-share-input').value = settings.tagShare;
    }
  }
  applyAppearance();
  // 上次拖出来的侧栏宽度（没存过就用默认）。用户要是已经在拖了就别覆盖他
  if (state.sidebarWidth === null) {
    state.sidebarWidth = applySideWidth(settings?.sidebarWidth ?? SIDE_W_DEFAULT);
  }
  state.compact = Boolean(settings?.compact);
  document.body.classList.toggle('compact', state.compact);
  bindDataTools();
  renderModuleList();
  applyModuleVisibility();
  renderSideNav();
  // 地址栏里带着 #/plan 这种就恢复过去，否则从「当前水平」开始
  const fromHash = `panel-${location.hash.replace(/^#\/?/, '')}`;
  // 还没填账号就先停在「账号」页，填过的话停在地址栏指向的页面（默认当前水平）
  // 账号和当前水平合并成一页了，冷启动也停在这一页
  showView(VIEW_IDS.includes(fromHash) ? fromHash : 'panel-overview', { save: false });
  // 顶栏轨道、平台战绩、右栏都先画一遍空态，免得等数据回来之前那一块是白板
  renderTopbar();
  renderPlatformBand();
  renderOjPie();
  renderCockpitRail();
  loadPlatforms();
  // VP 查询不依赖账号，后台把缓存好的区域赛列表拉回来（有 24h 缓存，通常秒回）
  loadVp();

  if (!settings?.handle) {
    setStatus('未连接');
    if (state.view === 'panel-team' && !state.team.loaded) loadTeams();
    if (state.view === 'panel-prep' && !state.prep.loaded) loadPrep();
    return;
  }

  $('handle-input').value = settings.handle;
  if (settings.target) {
    $('target-input').value = settings.target;
    $('target-range').value = settings.target;
    state.target = settings.target;
    state.hasSavedTarget = true;
  }
  if (settings.weekly) {
    $('weekly-input').value = settings.weekly;
    $('weekly-input-2').value = settings.weekly;
    state.weekly = settings.weekly;
  }

  // 每天打开应用时补一次提交（服务端 24 小时节流，一天只会真跑一次）。
  // 失败静默，不耽误后面的账号加载。
  state.handle = settings.handle;
  await syncRecentSubmissions(settings.handle);

  // 用户名加载失败时不要再往下生成计划——那样只会连着失败两次
  const loaded = await loadUser(false);
  if (loaded && settings.target) {
    await generatePlan(false, { scroll: false });
  }
  // 没计划的时候也要把「今天」卡片画出来，提示先去生成计划
  renderTodayCard();
  // 设置读完再起提醒，不然会把「已设好的提醒时间」当成没设
  startReminder();
  // 冷启动直接落在团队页（地址栏 #/team）：这时上面的懒加载挂点没触发，补一次
  if (state.view === 'panel-team' && !state.team.loaded) loadTeams();
  // 备赛页同理：冷启动带 #/prep 进来，补拉一次比赛清单和上次的方案
  if (state.view === 'panel-prep' && !state.prep.loaded) loadPrep();
}

// ---------- 题单筛选与导出 ----------
// 计划有上百道题时靠眼睛翻不现实。筛选只影响显示，不动计划本身，
// 导出的是「当前筛选出来的这几道」，粘群里或者存下来都能直接用。

const planFilter = { keyword: '', axis: '', year: '', min: null, max: null };

function planFilterActive() {
  return Boolean(
    planFilter.keyword || planFilter.axis || planFilter.year || planFilter.min != null || planFilter.max != null,
  );
}

function matchesPlanFilter(problem) {
  if (planFilter.axis && !(problem.axes ?? []).includes(planFilter.axis)) return false;
  if (planFilter.year && String(problem.year ?? '') !== String(planFilter.year)) return false;
  if (planFilter.min != null && (problem.rating ?? 0) < planFilter.min) return false;
  if (planFilter.max != null && (problem.rating ?? 9999) > planFilter.max) return false;
  if (planFilter.keyword) {
    // 用界面上的题号（ABC300E）参与搜索，这样搜 "abc" 也能筛出 AtCoder 的题
    const haystack = `${problemCodeText(problem)} ${problem.name}`.toLowerCase();
    if (!haystack.includes(planFilter.keyword.toLowerCase())) return false;
  }
  return true;
}

/** 把计划里出现过的方向和年份填进下拉框，选项跟着计划走。 */
function syncPlanFilterOptions(plan) {
  const axisSelect = $('plan-filter-axis');
  const yearSelect = $('plan-filter-year');
  if (!axisSelect || !yearSelect) return;
  const axes = new Set();
  const years = new Set();
  for (const stage of plan.stageList) {
    for (const problem of stage.problems) {
      for (const axis of problem.axes ?? []) axes.add(axis);
      if (problem.year) years.add(problem.year);
    }
  }
  axisSelect.innerHTML =
    '<option value="">全部方向</option>' +
    [...axes]
      .sort()
      .map((axis) => `<option value="${escapeHtml(axis)}">${escapeHtml(axis)}</option>`)
      .join('');
  yearSelect.innerHTML =
    '<option value="">全部年份</option>' +
    [...years]
      .sort((a, b) => b - a)
      .map((year) => `<option value="${year}">${year} 年</option>`)
      .join('');
  axisSelect.value = axes.has(planFilter.axis) ? planFilter.axis : '';
  yearSelect.value = years.has(Number(planFilter.year)) ? String(planFilter.year) : '';
}

function updatePlanFilterCount() {
  const box = $('plan-filter-count');
  if (!box) return;
  const plan = state.planData;
  if (!plan) {
    box.textContent = '';
    return;
  }
  const all = plan.stageList.reduce((sum, stage) => sum + stage.problems.length, 0);
  const visible = plan.stageList.reduce(
    (sum, stage) => sum + stage.problems.filter(matchesPlanFilter).length,
    0,
  );
  box.textContent = planFilterActive() ? `筛选后 ${visible} / ${all} 题` : `共 ${all} 题`;
}

function readPlanFilterInputs() {
  planFilter.keyword = $('plan-filter-keyword').value.trim();
  planFilter.axis = $('plan-filter-axis').value;
  planFilter.year = $('plan-filter-year').value;
  const min = Number($('plan-filter-min').value);
  const max = Number($('plan-filter-max').value);
  planFilter.min = Number.isFinite(min) && min > 0 ? min : null;
  planFilter.max = Number.isFinite(max) && max > 0 ? max : null;
}

for (const id of ['plan-filter-keyword', 'plan-filter-min', 'plan-filter-max']) {
  $(id).addEventListener('input', () => {
    readPlanFilterInputs();
    if (state.planData) renderPlan(state.planData);
  });
}
for (const id of ['plan-filter-axis', 'plan-filter-year']) {
  $(id).addEventListener('change', () => {
    readPlanFilterInputs();
    if (state.planData) renderPlan(state.planData);
  });
}

$('plan-filter-reset').addEventListener('click', () => {
  $('plan-filter-keyword').value = '';
  $('plan-filter-min').value = '';
  $('plan-filter-max').value = '';
  $('plan-filter-axis').value = '';
  $('plan-filter-year').value = '';
  readPlanFilterInputs();
  if (state.planData) renderPlan(state.planData);
});

/** 下载一个文本文件。桌面版会直接落到下载目录，网页版走浏览器下载。 */
function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportPlan(format) {
  const plan = state.planData;
  if (!plan) return;
  const problems = plan.stageList
    .flatMap((stage) => stage.problems)
    .filter(matchesPlanFilter);
  if (!problems.length) {
    setStatus('当前筛选没有题目，没什么可导出的');
    return;
  }

  const stamp = dateKey(new Date());
  if (format === 'csv') {
    const cell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [['题号', '题名', '难度', '方向', '链接']];
    for (const problem of problems) {
      rows.push([
        problemCodeText(problem),
        problem.name,
        problem.rating ?? '',
        (problem.axes ?? []).join(' / '),
        problem.url,
      ]);
    }
    // 带 BOM，Excel 打开中文表头才不会乱码
    downloadText(`acm-plan-${stamp}.csv`, `\ufeff${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`);
  } else {
    const lines = [`# ACM 训练台题单 · 目标 ${plan.target} 分`, '', '| 题号 | 题名 | 难度 | 方向 |', '| --- | --- | --- | --- |'];
    for (const problem of problems) {
      lines.push(
        `| [${problemCodeText(problem)}](${problemHref(problem)}) | ${problem.name} | ${
          problem.rating ?? '—'
        } | ${(problem.axes ?? []).join(' / ') || '—'} |`,
      );
    }
    downloadText(`acm-plan-${stamp}.md`, lines.join('\n'));
  }
  setStatus(`已导出 ${problems.length} 道题`);
}

$('plan-export-md').addEventListener('click', () => exportPlan('md'));
$('plan-export-csv').addEventListener('click', () => exportPlan('csv'));

// ---------- 打卡提醒 ----------
// 到点还没打勾就提醒一次。只在本机、只在这程序开着的时候生效，不联网。
// 系统通知被系统设置挡掉时，退回到「今天」卡片上写一行，至少不会白设。

let remindTimer = null;

function renderReminderHint() {
  const hint = $('remind-hint');
  if (!hint) return;
  hint.classList.remove('error');
  if (!state.remindAt) {
    hint.textContent = '默认关闭。设好时间后，到点当天还有没打勾的题才会提醒。';
    return;
  }
  hint.textContent = `每天 ${state.remindAt} 提醒${
    state.remindLast ? `（上次提醒：${state.remindLast}）` : '（今天还没提醒过）'
  }。`;
}

async function showReminder(title, body) {
  try {
    if (typeof Notification === 'undefined') return false;
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    if (permission !== 'granted') return false;
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

/** 到点检查一次。同一天只提醒一次，题都打勾了就不打扰。 */
async function checkReminder() {
  if (!state.remindAt || !state.handle || !state.schedule) return;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm < state.remindAt) return;

  const todayKey = dateKey(now);
  if (state.remindLast === todayKey) return;

  // 今天还剩几题：直接复用日历那条带钉子的时间线，免得两处口径不一样
  const overview = todayOverview({
    problems: state.planProblems,
    weekly: state.weekly,
    restDays: state.restDays,
    dayOff: state.dayOff,
    startDate: state.planStart ?? now,
    today: now,
    doneKeys: state.done,
    timeline: state.schedule,
  });
  const remaining = overview.todayProblems.filter(
    (problem) => !state.done.has(`${problem.contestId}-${problem.index}`),
  ).length;
  if (remaining <= 0) return;

  state.remindLast = todayKey;
  saveSettings({ remindLast: todayKey });
  const delivered = await showReminder(`今天还有 ${remaining} 题`, 'ACM 训练台：做完记得回来打勾。');
  state.reminderBanner = delivered
    ? `已在 ${hhmm} 提醒你：今天还有 ${remaining} 题`
    : `到 ${hhmm} 了，今天还有 ${remaining} 题（系统通知没弹出来，检查一下 Windows 的通知设置）`;
  renderTodayCard();
  renderReminderHint();
}

function startReminder() {
  renderReminderHint();
  if ($('remind-at')) $('remind-at').value = state.remindAt ?? '';
  if (remindTimer) clearInterval(remindTimer);
  // 半分钟查一次，够及时也不费电
  remindTimer = setInterval(checkReminder, 30_000);
  checkReminder();
}

$('remind-save').addEventListener('click', () => {
  const value = $('remind-at').value;
  if (!/^\d{2}:\d{2}$/.test(value)) {
    const hint = $('remind-hint');
    hint.textContent = '先选一个时间。';
    hint.classList.add('error');
    return;
  }
  state.remindAt = value;
  // 换了时间，今天就重新算一次，不然改早了当天不会再提醒
  state.remindLast = null;
  state.reminderBanner = null;
  saveSettings({ remindAt: value, remindLast: '' });
  renderReminderHint();
  renderTodayCard();
  setStatus(`已设置每天 ${value} 提醒`);
});

$('remind-off').addEventListener('click', () => {
  state.remindAt = null;
  state.remindLast = null;
  state.reminderBanner = null;
  if ($('remind-at')) $('remind-at').value = '';
  saveSettings({ remindAt: '', remindLast: '' });
  renderReminderHint();
  renderTodayCard();
  setStatus('已关闭提醒');
});

bindAppearance();
bindSideResizer();
// 冷启动时先把「今天」卡片摆出来；还没生成计划的话它会提示去生成
renderTodayCard();
restoreSession();
// 启动时把上次的训练结果读出来。原来只在点「开始训练」之后才刷新，
// 重启程序后「推题模型」那栏又会显示成「还没有训练过」。
refreshTraining();

// ---------- 数据安全：备份 / 导出 / 导入 / 检查更新 ----------
//
// 都是本机操作，不联网的只有「检查更新」那一个（要问 GitHub 最新 Release）。

function bindDataTools() {
  const hint = $('data-hint');
  const defaultHint = hint.textContent;
  const say = (text, error = false) => {
    hint.textContent = text;
    hint.classList.toggle('error', error);
  };

  $('backup-btn')?.addEventListener('click', async () => {
    say('正在备份…');
    try {
      const result = await postJson('/api/backup', {});
      say(`已备份到 ${result.dir}（${result.name}，${Math.round(result.size / 1024)} KB）`);
    } catch (error) {
      say(`备份失败：${error.message}`, true);
    }
  });

  $('export-btn')?.addEventListener('click', async () => {
    say('正在导出…');
    try {
      const data = await getJson('/api/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `acm-trainer-data-${dateKey(new Date())}.json`;
      link.click();
      URL.revokeObjectURL(url);
      say('已导出：设置（不含 API Key）、勾选进度、屏蔽表、虚拟赛记录、做题手感。');
    } catch (error) {
      say(`导出失败：${error.message}`, true);
    }
  });

  $('import-btn')?.addEventListener('click', () => $('import-file')?.click());
  $('import-file')?.addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    say('正在导入…');
    try {
      const text = await file.text();
      const response = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: text,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? '导入失败');
      say(
        `导入完成：进度 ${result.progress} 条、屏蔽 ${result.blocked} 条、虚拟赛 ${result.virtual} 条、手感 ${result.feedback} 条。刷新一下页面生效。`,
      );
    } catch (error) {
      say(`导入失败：${error.message}`, true);
    } finally {
      event.target.value = '';
    }
  });

  $('update-btn')?.addEventListener('click', async () => {
    say('正在问 GitHub…');
    const info = await checkForUpdates({ force: true });
    if (!info) {
      say('没问出结果——多半是没网，或者 GitHub 这会儿不通。', true);
      return;
    }
    say(
      info.newer
        ? `有新版本 v${info.latest}，下面可以直接下载。`
        : defaultHint, // 卡片上已经写了「已经是最新」，这行不重复
    );
  });

  const compact = $('compact-mode');
  if (compact) {
    compact.checked = Boolean(state.compact);
    document.body.classList.toggle('compact', state.compact);
    compact.addEventListener('change', () => {
      state.compact = compact.checked;
      document.body.classList.toggle('compact', state.compact);
      saveSettings({ compact: state.compact });
    });
  }
}

// ---------- 今日卡片上的几个小动作 ----------

/** 把今天的题单复制成一段 Markdown，方便贴群里或记到笔记里。 */
async function copyTodayList() {
  const today = state.schedule?.days.find((day) => day.date === dateKey(new Date()));
  const items = today?.problems ?? [];
  if (!items.length) {
    toast('今天没有安排题目。');
    return;
  }
  const text = [
    `【今天要做的题】${formatMonthDay(dateKey(new Date()))}`,
    ...items.map(
      (problem, index) =>
        `${index + 1}. ${problemCodeText(problem)} ${problem.name}（${problem.rating ?? '?'} 分）${problemHref(problem)}`,
    ),
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    toast(`已复制今天的 ${items.length} 道题。`);
  } catch {
    toast('浏览器不让复制，手动选一下吧。', { error: true });
  }
}

/** 给某道题标一下「这道题对我来说是什么难度」，用来微调后面的练习区间。 */
async function sendFeedback(contestId, index, feel) {
  try {
    await postJson('/api/feedback', { handle: state.handle, contestId, index, feel });
    state.feedback.set(`${contestId}-${index}`, feel);
    toast(`已记下：${FEEL_LABELS[feel]}`);
    // 立刻重画一次，让刚点的按钮变成选中态：不重画的话点了只弹一条提示、按钮还是灰的，
    // 看着像没记上
    renderTodayCard();
  } catch (error) {
    toast(`记录失败：${error.message}`, { error: true });
  }
}

const FEEL_LABELS = { too_easy: '秒了', ok: '刚好', hard: '卡住', read_editorial: '看题解' };

/** 今日卡片上排一行「秒了 / 刚好 / 卡住 / 看题解」。 */
function feedbackButtons(key) {
  const current = state.feedback.get(key);
  return `<span class="feel-row">${Object.entries(FEEL_LABELS)
    .map(
      ([value, label]) =>
        `<button type="button" class="feel-btn${current === value ? ' active' : ''}" data-feel="${value}" data-feel-key="${key}">${label}</button>`,
    )
    .join('')}</span>`;
}

/** 赛前热身包：24 小时内有比赛时显示在今日卡片上面。 */
function renderWarmup() {
  const box = $('warmup-card');
  const warmup = state.warmup;
  if (!box || !warmup?.problems?.length) {
    box?.classList.add('hidden');
    return;
  }
  const when = new Date(warmup.contest.startTime * 1000).toLocaleString(intlLocale, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  box.className = 'today-card';
  box.innerHTML = `
    <div class="today-head">
      <div class="today-when"><span class="today-title">赛前热身</span>
        <span class="today-date">${escapeHtml(warmup.contest.name)} · ${when}</span></div>
    </div>
    <div class="today-list">${warmup.problems
      .map(
        (problem) => `<div class="today-row">
          <span class="problem-code">${problemCodeText(problem)}</span>
          <span class="today-name"><a class="problem-name" href="${problemHref(problem)}" target="_blank" rel="noreferrer">${escapeHtml(problem.name)}</a></span>
          ${ratingBadge(problem.rating)}
        </div>`,
      )
      .join('')}</div>
    <p class="subtle" style="margin:10px 0 0">比赛当天别碰新知识点，这两道热热身就行。</p>`;
}

/** 复盘卡：最近 20 题 vs 再往前 20 题。 */
function retroLine(retro) {
  if (!retro?.current) return null;
  const { current, previous, delta, oneShotDelta } = retro;
  if (isEnglish) {
    const parts = [
      `Last 20 problems: average ${current.avgRating} pts, ${current.oneShot}% solved on the first try`,
    ];
    if (previous && delta != null) {
      const trend =
        delta > 0
          ? `${delta} pts higher than the previous round`
          : delta < 0
            ? `${-delta} pts lower than the previous round`
            : 'same as the previous round';
      const smooth = oneShotDelta > 0 ? ', more first-try solves' : oneShotDelta < 0 ? ', fewer first-try solves' : '';
      parts.push(`${trend}${smooth}`);
    }
    if (current.topAxes?.length) {
      parts.push(`Mainly practiced ${current.topAxes.map((row) => `${translate(row.axis)} ${row.count}`).join(', ')}`);
    }
    return parts.join('; ');
  }
  const parts = [`最近 20 题平均 ${current.avgRating} 分，一次过 ${current.oneShot}%`];
  if (previous && delta != null) {
    const trend = delta > 0 ? `比上一轮高 ${delta} 分` : delta < 0 ? `比上一轮低 ${-delta} 分` : '和上一轮持平';
    const smooth = oneShotDelta > 0 ? '，一次过变多了' : oneShotDelta < 0 ? '，一次过变少了' : '';
    parts.push(`${trend}${smooth}`);
  }
  if (current.topAxes?.length) {
    parts.push(`主要练了 ${current.topAxes.map((row) => `${row.axis} ${row.count}`).join('、')}`);
  }
  return parts.join('；');
}

/** 把成长曲线那张 SVG 存成文件（不引入作图库，直接序列化）。 */
function exportChartSvg() {
  const svg = document.querySelector('#growth-chart svg');
  if (!svg) {
    toast('成长曲线还没画出来，先去「成长」页看一眼。', { error: true });
    return;
  }
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const blob = new Blob([clone.outerHTML], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `acm-trainer-growth-${dateKey(new Date())}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

// ---------- 键盘操作 ----------
// 计划表很长，鼠标点checkbox 累；↑/↓ 移动高亮行，空格打勾。
document.addEventListener('keydown', (event) => {
  if (event.target.matches('input, textarea, select')) return;
  if (!['ArrowUp', 'ArrowDown', ' '].includes(event.key)) return;
  const rows = [...document.querySelectorAll('#plan-stages tr[data-key]')];
  if (!rows.length) return;
  const current = rows.findIndex((row) => row.classList.contains('cursor'));

  if (event.key === ' ') {
    event.preventDefault();
    const row = current < 0 ? rows[0] : rows[current];
    row.querySelector('input[type="checkbox"]')?.click();
    if (current < 0) {
      rows[0].classList.add('cursor');
      rows[0].scrollIntoView({ block: 'nearest' });
    }
    return;
  }

  event.preventDefault();
  const next =
    event.key === 'ArrowDown'
      ? Math.min(rows.length - 1, current + 1)
      : Math.max(0, current < 0 ? 0 : current - 1);
  rows.forEach((row) => row.classList.remove('cursor'));
  rows[next].classList.add('cursor');
  rows[next].scrollIntoView({ block: 'nearest' });
});

// ---------- 计划页：按天看 ----------
// 默认按「阶段」看（一长条）；点「按天看」就把整份计划按日程分组，
// 一天一个可折叠的小块，符合「今天要做哪几题」的使用习惯。
let planByDay = false;

function planByDayHtml() {
  const days = (state.schedule?.days ?? []).filter((day) => day.problems.length);
  if (!days.length) {
    return '<p class="subtle">日程还没排出来，先生成计划。</p>';
  }
  const today = dateKey(new Date());
  return days
    .map((day) => {
      const ratings = day.problems.map((problem) => problem.rating ?? 0);
      const spread = ratings.length > 1 ? Math.max(...ratings) - Math.min(...ratings) : 0;
      const done = day.problems.filter((problem) =>
        state.done.has(`${problem.contestId}-${problem.index}`),
      ).length;
      const span = spread >= 100 ? ` · 跨度 ${spread}` : '';
      const flag = day.date === today ? ' class="day-group today"' : ' class="day-group"';
      return `<details${flag}${day.date === today ? ' open' : ''}>
        <summary>
          <span class="day-date">${formatMonthDay(day.date)}</span>
          <span class="day-meta">${day.problems.length} 题 · ${ratings.join(' / ')} 分${span} · 已完成 ${done}/${day.problems.length}</span>
        </summary>
        <table class="problem-table">${day.problems
          .map((problem) => problemRow(problem, problem.rating))
          .join('')}</table>
      </details>`;
    })
    .join('');
}

$('plan-day-toggle').addEventListener('click', () => {
  planByDay = !planByDay;
  $('plan-day-toggle').textContent = planByDay ? '按阶段看' : '按天看';
  $('plan-day-toggle').classList.toggle('primary', planByDay);
  if (state.planData) renderPlan(state.planData);
});
