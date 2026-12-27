// 按天排布训练计划。
//
// 输入是训练计划里那串有序题目，输出是「哪天做哪几题」。
// 纯计算，不碰 DOM，方便单独测试。

// 纯函数模块可能在 Node 里直接测试（没有 document），默认保持中文。
const EN = typeof document !== 'undefined'
  && !/^zh(?:[-_]|$)/i.test(document.documentElement.lang || 'zh');
export const WEEKDAY_LABELS = EN
  ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 本地日期 → 'YYYY-MM-DD'。不能用 toISOString，那会按 UTC 算，跨时区会错一天。 */
export function dateKey(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date, count) {
  const next = startOfDay(date);
  next.setDate(next.getDate() + count);
  return next;
}

/** 这一周的开始（周日）。 */
export function startOfWeek(date) {
  return addDays(date, -date.getDay());
}

/**
 * 把「一天最多几道」的平台摊开。
 *
 * 计划那边已经按「每天几题」摊过一遍，但真正排期时某天可能多一题、少一题
 * （休息日、某天没空、每周题量不是 7 的倍数），跨过原来的分组边界就会把
 * 同一平台的两道题挤到同一天。这里排完之后再对一次：把多出来的题跟别的天里
 * 难度最接近的题换个位置，一天之内的难度曲线基本不动。
 */
function capPlatformsPerDay(days, caps) {
  const limited = Object.entries(caps).filter(([, cap]) => Number(cap) > 0);
  if (!limited.length || days.length < 2) return days;

  const platformOf = (problem) => problem.platform ?? 'codeforces';
  const countOf = (day, platform) =>
    day.problems.reduce((total, p) => total + (platformOf(p) === platform ? 1 : 0), 0);
  const moved = new Set();

  for (const day of days) {
    for (const [platform, cap] of limited) {
      while (countOf(day, platform) > cap) {
        let fromIndex = -1;
        for (let i = day.problems.length - 1; i >= 0; i -= 1) {
          const problem = day.problems[i];
          if (platformOf(problem) === platform && !moved.has(problem)) {
            fromIndex = i;
            break;
          }
        }
        if (fromIndex < 0) break;
        const mover = day.problems[fromIndex];

        let best = null;
        for (const other of days) {
          if (other === day) continue;
          if (countOf(other, platform) >= cap) continue;
          for (let i = 0; i < other.problems.length; i += 1) {
            const candidate = other.problems[i];
            if (moved.has(candidate)) continue;
            const candidatePlatform = platformOf(candidate);
            if (candidatePlatform === platform) continue;
            // 换进来的题不能把本天另一个限流平台顶爆
            const candidateCap = caps[candidatePlatform];
            if (candidateCap != null && countOf(day, candidatePlatform) >= candidateCap) continue;
            const cost = Math.abs((candidate.rating ?? 0) - (mover.rating ?? 0));
            if (cost > 150) continue;
            if (!best || cost < best.cost) best = { other, index: i, candidate, cost };
          }
        }
        if (!best) break;

        best.other.problems[best.index] = mover;
        day.problems[fromIndex] = best.candidate;
        moved.add(mover);
        moved.add(best.candidate);
      }
    }
  }
  for (const day of days) {
    day.problems.sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));
    day.stages = [...new Set(day.problems.map((p) => p.stage).filter((s) => s != null))];
  }
  return days;
}

/**
 * 把题目分配到具体日期。
 *
 * 规则：
 * - 每周的题量摊到该周「可做的日子」上，均分后余数给靠前的几天；
 * - restDays 是每周固定休息的日子（0=周日）；
 * - dayOff 是特定日期不做题，值是原因（例如「聚餐」）；
 * - 第一周如果已经过了一半，按剩余可做天数比例折算，不会把一整周的量压到两三天里。
 */
export function buildSchedule({
  problems = [],
  weekly = 10,
  restDays = [],
  dayOff = {},
  startDate = new Date(),
  maxWeeks = 60,
  // 有些平台一天最多几道：AtCoder 和洛谷各一道。传 null 表示不管。
  platformCaps = { atcoder: 1, luogu: 1 },
} = {}) {
  const rest = new Set(restDays.map(Number));
  const off = dayOff ?? {};
  const firstDay = startOfDay(startDate);
  const perWeek = Math.max(1, Math.round(weekly));

  const isOff = (date) => rest.has(date.getDay()) || Object.hasOwn(off, dateKey(date));
  const noteOf = (date) => off[dateKey(date)] ?? null;

  // 先把每天的配额算出来
  const quotaByDate = new Map();
  let cursor = startOfWeek(firstDay);

  for (let week = 0; week < maxWeeks; week += 1) {
    const weekDates = Array.from({ length: 7 }, (_, offset) => addDays(cursor, offset));
    const fullActive = weekDates.filter((date) => !isOff(date)).length;
    // 本周里还没过去、也没被标记休息的日子
    const usable = weekDates.filter((date) => date >= firstDay && !isOff(date));

    if (usable.length && fullActive > 0) {
      const partial = usable.length < fullActive;
      const target = partial
        ? Math.max(1, Math.round((perWeek * usable.length) / fullActive))
        : perWeek;
      const base = Math.floor(target / usable.length);
      let remainder = target - base * usable.length;
      for (const date of usable) {
        quotaByDate.set(dateKey(date), base + (remainder-- > 0 ? 1 : 0));
      }
    }
    cursor = addDays(cursor, 7);
    if (quotaByDate.size > 400) break;
  }

  // 再把题目按顺序填进去
  const sortedDates = [...quotaByDate.keys()].sort();
  const days = [];
  let index = 0;

  for (const key of sortedDates) {
    const quota = quotaByDate.get(key);
    const assigned = problems.slice(index, index + quota);
    index += assigned.length;
    const date = parseDateKey(key);
    // 一天之内按难度从易到难。
    // 计划那边是按「每天几题」分组发的牌，但实际排期里某天可能多一题、少一题
    // （休息日、某天没空、每周题量不是 7 的倍数），一跨组边界就会先难后易，
    // 界面上看着乱。这里统一再排一次，分配结果不变，只是显示顺序。
    const dayProblems = [...assigned].sort((a, b) => (a.rating ?? 0) - (b.rating ?? 0));
    days.push({
      date: key,
      weekday: date.getDay(),
      label: WEEKDAY_LABELS[date.getDay()],
      quota,
      problems: dayProblems,
      stages: [...new Set(dayProblems.map((problem) => problem.stage).filter((s) => s != null))],
    });
    if (index >= problems.length) break;
  }

  if (platformCaps) capPlatformsPerDay(days, platformCaps);

  // 休息日也放进来，界面上要能显示「这天不做」
  const horizonEnd = days.length ? days[days.length - 1].date : dateKey(firstDay);
  const restDates = [];
  for (let date = firstDay; dateKey(date) <= horizonEnd; date = addDays(date, 1)) {
    if (isOff(date)) {
      restDates.push({
        date: dateKey(date),
        weekday: date.getDay(),
        label: WEEKDAY_LABELS[date.getDay()],
        reason: noteOf(date),
      });
    }
  }

  const byDate = new Map(days.map((day) => [day.date, day]));
  const totalProblems = days.reduce((sum, day) => sum + day.problems.length, 0);

  return {
    days,
    byDate,
    restDates,
    totalProblems,
    startDate: dateKey(firstDay),
    endDate: days.length ? days[days.length - 1].date : dateKey(firstDay),
    weeks: days.length ? Math.ceil(days.length / Math.max(1, 7 - rest.size)) : 0,
    perActiveDay: days.length ? Math.round((totalProblems / days.length) * 10) / 10 : 0,
  };
}

/** 题目在日程里的标识。 */
export const problemKey = (problem) => `${problem.contestId}-${problem.index}`;

/**
 * 带「钉住的日子」的排期。
 *
 * 为什么需要它：日程原本是每次打开时从计划顺序现算的，于是只要计划顺序、每周题量、
 * 休息日任何一项变了，过去那些天也会跟着重排——昨天做完的题第二天换了另一道，
 * 换进来的题没做过，又会被日程当成「过期没做完」收进待补题。
 *
 * 现在把过去的日子（以及今天已经开始做的）钉在库里：它们原样搬进结果，
 * 剩下的题从最后一个钉住的日子之后接着按老规矩铺。钉住那天要显示的信息
 * （阶段、方向）优先用计划里那份，计划里已经翻不到了就用服务端从题库补齐的那份，
 * 这样历史永远看得见。
 *
 * pinnedDays 是「日期 → 题目数组」。没有它时结果与 buildSchedule 完全一致。
 */
export function layoutWithPins({
  problems = [],
  pinnedDays = {},
  weekly = 10,
  restDays = [],
  dayOff = {},
  startDate = new Date(),
  maxWeeks = 60,
  platformCaps = { atcoder: 1, luogu: 1 },
  todayKey = dateKey(new Date()),
} = {}) {
  const rest = new Set(restDays.map(Number));
  const off = dayOff ?? {};
  const isOff = (key) => {
    const date = parseDateKey(key);
    return rest.has(date.getDay()) || Object.hasOwn(off, key);
  };

  const inPlan = new Map(problems.map((problem) => [problemKey(problem), problem]));
  // 计划自己是哪天立下来的：比它还早的钉子属于**上一份计划**，不是这一份的历史。
  // 以前不区分，旧计划的日程会被当成新计划的过去照常摆出来，「今天之前该做完」
  // 于是把十几二十天的旧任务全算进来（109 题的日历报出 160 多题、落后二十多天），
  // 补题数量也就永远对不上。计划换了就从它建立起算，旧的那份不再掺和。
  const planStart = startOfDay(startDate);
  const planStartKey = dateKey(planStart);
  const frozenDates = [];
  const frozenProblems = new Map();
  const frozenKeys = new Set();

  for (const [date, list] of Object.entries(pinnedDays ?? {})) {
    if (!Array.isArray(list) || !list.length) continue;
    if (date < planStartKey) continue;
    // 事后把某天设成休息，那天的钉子就摘掉、题退回池子往后顺延——和「这天没空」
    // 原本的语义（题目自动顺延、总量不变）一致。但只对今天及以后生效：
    // 过去的日子已经发生了，不能因为现在多勾一个休息日就把历史掏空。
    if (date >= todayKey && isOff(date)) continue;
    const resolved = [];
    for (const problem of list) {
      if (!problem || problem.contestId == null || problem.index == null) continue;
      const key = problemKey(problem);
      if (frozenKeys.has(key)) continue;
      frozenKeys.add(key);
      resolved.push(inPlan.get(key) ?? problem);
    }
    if (!resolved.length) continue;
    frozenDates.push(date);
    frozenProblems.set(date, resolved);
  }
  frozenDates.sort();

  const remaining = problems.filter((problem) => !frozenKeys.has(problemKey(problem)));
  const lastFrozen = frozenDates.length ? frozenDates[frozenDates.length - 1] : null;
  // 尾巴最早也只能从计划建立那天开始。少了这一条，最后一个钉子之后、计划起始
  // 之前的那几天会被现算出题、又被当成「过去」钉进库——日历上就凭空多出几天
  // 历史任务（用户反馈的「调完题量前几天的待做题变多了」）。
  let tailStart = lastFrozen ? addDays(parseDateKey(lastFrozen), 1) : planStart;
  if (tailStart < planStart) tailStart = planStart;
  const tail = buildSchedule({
    problems: remaining,
    weekly,
    restDays,
    dayOff,
    startDate: tailStart,
    maxWeeks,
    platformCaps,
  });

  const days = [
    ...frozenDates.map((date) => {
      const list = frozenProblems.get(date);
      const parsed = parseDateKey(date);
      return {
        date,
        weekday: parsed.getDay(),
        label: WEEKDAY_LABELS[parsed.getDay()],
        quota: list.length,
        problems: list,
        pinned: true,
        stages: [...new Set(list.map((problem) => problem.stage).filter((s) => s != null))],
      };
    }),
    ...tail.days.map((day) => ({ ...day, pinned: false })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const byDate = new Map(days.map((day) => [day.date, day]));
  const firstDate = frozenDates.length ? frozenDates[0] : tail.startDate;
  const endDate = days.length ? days[days.length - 1].date : dateKey(startOfDay(startDate));
  const totalProblems = days.reduce((sum, day) => sum + day.problems.length, 0);

  // 休息日整段重算：钉住的日子和后面铺的日子可能不连续，得按合并后的范围来。
  // 已经有题的日子不算休息——否则「事后把某个过去的周日勾成休息」会把那天
  // 已经发生的事盖掉，日历上写着休息、点开却是四道题。
  const restDates = [];
  for (let date = parseDateKey(firstDate); dateKey(date) <= endDate; date = addDays(date, 1)) {
    const key = dateKey(date);
    if (isOff(key) && !byDate.has(key)) {
      restDates.push({
        date: key,
        weekday: date.getDay(),
        label: WEEKDAY_LABELS[date.getDay()],
        reason: off[key] ?? null,
      });
    }
  }

  return {
    days,
    byDate,
    restDates,
    totalProblems,
    startDate: firstDate,
    endDate,
    weeks: days.length ? Math.ceil(days.length / Math.max(1, 7 - rest.size)) : 0,
    perActiveDay: days.length ? Math.round((totalProblems / days.length) * 10) / 10 : 0,
    pinnedDates: frozenDates,
  };
}

/**
 * 「今天」这张卡片要用的数据。
 *
 * 日程锚在「计划定下来的那天」而不是今天：同一份计划里每一天做哪几题是固定的，
 * 勾掉一题不会让后面的题往前顶。锚在今天的话，勾完一道题，整条日程就往前挪一格，
 * 今天这张卡片永远显示 0/2，进度条也就没意义了。
 *
 * 「落后几天」按**今天之前**该做完的题算（不含今天），
 * 否则每天早上一起床就凭空落后一整天。落后的题数除以平均每天题量换成天数：
 * 欠 6 题看不出要多久补完，「落后 3 天」一眼就能判断今天要不要加把劲。
 */
export function todayOverview({
  problems = [],
  weekly = 10,
  restDays = [],
  dayOff = {},
  startDate = new Date(),
  today = new Date(),
  doneKeys = new Set(),
  // 直接传 layoutWithPins 的结果（带钉子的那条时间线）。不传才自己 buildSchedule。
  // 必须传：日历显示的是「钉住的历史 + 从最后一个钉子接着铺」，
  // 卡片要是自己从计划第一天重排，中间有过换题/改设置/补打休息日，两边今天就会岔开。
  timeline = null,
} = {}) {
  const keyOf = (problem) => `${problem.contestId}-${problem.index}`;
  const tl = timeline ?? buildSchedule({ problems, weekly, restDays, dayOff, startDate });
  const todayKey = dateKey(today);
  const todayDay = tl.byDate.get(todayKey) ?? null;
  const todayProblems = todayDay?.problems ?? [];

  // 今天之前该做完的题（今天这一天的量不算进来，不然每天开局就落后）
  let dueCount = 0;
  for (const day of tl.days) {
    if (day.date >= todayKey) break;
    dueCount += day.problems.length;
  }
  const doneCount = problems.filter((problem) => doneKeys.has(keyOf(problem))).length;
  const perDay = tl.perActiveDay || Math.max(1, weekly / 7);
  const nextDay = tl.days.find((day) => day.date > todayKey) ?? null;

  return {
    startDate: tl.startDate,
    endDate: tl.endDate,
    todayKey,
    todayProblems,
    todayDone: todayProblems.filter((problem) => doneKeys.has(keyOf(problem))).length,
    dueCount,
    doneCount,
    totalProblems: problems.length,
    // 正数=落后，负数=超前（把后面几天的题提前做了）
    behindDays: perDay > 0 ? (dueCount - doneCount) / perDay : 0,
    perDay,
    // 距计划原定的结束日还有几个日历天
    daysLeft: Math.round((parseDateKey(tl.endDate) - startOfDay(today)) / 86400000),
    restDay: tl.restDates.find((item) => item.date === todayKey) ?? null,
    nextDay,
    inRange:
      problems.length > 0 &&
      (Boolean(todayDay) || tl.restDates.some((item) => item.date === todayKey)),
  };
}

/** 生成某个月的日历矩阵（按周分组，每行 7 天），用于月视图渲染。 */
export function monthMatrix(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const cells = [];
  for (let date = startOfWeek(first); date <= last; date = addDays(date, 1)) {
    cells.push({
      date: dateKey(date),
      day: date.getDate(),
      weekday: date.getDay(),
      inMonth: date.getMonth() === month,
    });
  }
  while (cells.length % 7 !== 0) {
    const last = parseDateKey(cells[cells.length - 1].date);
    const next = addDays(last, 1);
    cells.push({ date: dateKey(next), day: next.getDate(), weekday: next.getDay(), inMonth: false });
  }
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * 热力图网格：列是周，行是星期几。
 * 默认从「今天」往前铺 53 周（约一年），和 Codeforces 个人页的做法一致。
 */
export function heatmapWeeks({ end = new Date(), weekCount = 53 } = {}) {
  const start = addDays(startOfWeek(end), -(weekCount - 1) * 7);
  const weeks = [];
  for (let week = 0; week < weekCount; week += 1) {
    const column = [];
    for (let day = 0; day < 7; day += 1) {
      const date = addDays(start, week * 7 + day);
      column.push({
        date: dateKey(date),
        day: date.getDate(),
        month: date.getMonth(),
        weekday: date.getDay(),
        future: date > startOfDay(end),
      });
    }
    weeks.push(column);
  }
  return weeks;
}
