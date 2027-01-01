// ============ Helpers ============
let lang = localStorage.getItem("workout-lang") || "ar";
const tr = (ar, en) => (lang === "ar" ? ar : en);
const L = v => (typeof v === "string" ? v : (v && (v[lang] || v.en)) || "");
const $ = id => document.getElementById(id);
const get = (k, f) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? f; } catch (e) { return f; } };
const put = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch (e) {
    // Quota full: say so on every failed save, so nothing is lost silently.
    showToast(tr("⚠️ مساحة التخزين ممتلئة! البيانات دي مش هتتحفظ. اعمل نسخة احتياطية من السجل.", "⚠️ Storage is full! This data was not saved. Back up your history now."));
    return false;
  }
};
const pad = n => String(n).padStart(2, "0");
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const rid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const enOf = n => (typeof n === "string" ? n : n.en);
const keyEx = k => k.slice(0, k.lastIndexOf("-"));
const keySi = k => +k.slice(k.lastIndexOf("-") + 1);
const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00") - Date.parse(a + "T00:00:00")) / 86400000);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pend = { k: null };
// First tap arms the action, second tap confirms it.
function confirmTap(key) { if (pend.k !== key) { pend.k = key; return false; } pend.k = null; return true; }
const armed = key => pend.k === key;
function parseWeights(str) {
  const p = String(str).split(/[,،\s]+/).filter(Boolean).map(Number);
  if (p.length < 1 || p.length > 10) return null;
  if (p.some(n => !Number.isFinite(n) || n < 0 || n > 500)) return null;
  return p;
}

// ============ Templates ============
// Row format: [English name, Arabic name or null, English muscle, Arabic muscle or null, weights per set]
const JADOO_TEMPLATE = {
  id: "jadoo",
  name: { ar: "برنامج كوتش جدو (3 أيام)", en: "Coach Gedo program (3 days)" },
  days: [
    { name: { ar: "أمامي", en: "Anterior" }, rows: [
      ["Incline Chest Press", "ضغط صدر مائل", "Upper chest", "الصدر العلوي", [55, 55]],
      ["Flat Chest Press", "ضغط صدر مستوي", "Mid chest", "الصدر الأوسط", [20, 15]],
      ["Lateral Raises", "رفرفة جانبية للكتف", "Side delts", "الكتف الجانبي", [5, 5, 5]],
      ["Preacher Curl", "بايسبس على المسند", "Biceps", "البايسبس", [40, 40]],
      ["Leg Extension", "فرد الركبة على الجهاز", "Quads", "الفخذ الأمامي", [55, 60]],
      ["Adductors", "ضم الفخذ الداخلي", "Adductors", "الفخذ الداخلي", [50, 50]],
      ["Pallof Press", "شد الكور ضد الدوران", "Core", "الكور", [10]],
      ["Reverse Wrist Curl", "ثني الرسغ بقبضة عكسية", "Forearms", "الساعد", [50]]
    ]},
    { name: { ar: "خلفي", en: "Posterior" }, rows: [
      ["Lat Pulldown - Wide Grip", "سحب علوي بقبضة عريضة", "Lats", "عرض الظهر", [85, 85]],
      ["T-Bar Row - Wide Grip", "تجديف تي بار بقبضة عريضة", "Mid back", "منتصف الظهر", [35, 35]],
      ["Traps", "هز الكتفين (الترابيس)", "Traps", "الترابيس", [80]],
      ["Rear Delt - Reverse Grip", "رفرفة الكتف الخلفي بقبضة عكسية", "Rear delts", "الكتف الخلفي", [130, 130]],
      ["Triceps Pushdown", "تمديد الترايسبس بالكابل", "Triceps", "الترايسبس", [55, 55, 55]],
      ["Leg Curl", "ثني الفخذ الخلفي", "Hamstrings", "الفخذ الخلفي", [160, 160]],
      ["Calves", "رفع السمانة", "Calves", "السمانة", [15, 15]]
    ]},
    { name: { ar: "علوي", en: "Upper" }, rows: [
      ["Incline Chest Press", "ضغط صدر مائل", "Upper chest", "الصدر العلوي", [25, 25]],
      ["Flat Chest Fly", "فراشة الصدر", "Chest", "الصدر", [115, 115]],
      ["Seated Row - Wide Grip", "تجديف جلوس بقبضة عريضة", "Upper / mid back", "الظهر العلوي / الأوسط", [90, 90]],
      ["Seated Row - Close Grip", "تجديف جلوس بقبضة ضيقة", "Back thickness", "سمك الظهر", [90, 90]],
      ["Lateral Raises", "رفرفة جانبية للكتف", "Side delts", "الكتف الجانبي", [5, 7.5]],
      ["Overhead Triceps Extension", "تمديد الترايسبس فوق الراس", "Triceps (long head)", "الترايسبس (Long Head)", [5, 5]],
      ["Incline Non-Cheat Curl", "بايسبس مائل بدون غش", "Biceps (long head)", "البايسبس (Long Head)", [7.5, 7.5]]
    ]}
  ]
};
// Coach Gedo 4-day split (Push / Pull / Legs / Upper), from the Training Blueprint.
// Weights are not in the blueprint, so every set starts at 0 for the user to fill in.
// Where the blueprint offers a choice, the first option is used; swap it in the editor if needed.
const GEDO4_TEMPLATE = {
  id: "gedo4",
  name: { ar: "برنامج كوتش جدو (4 أيام)", en: "Coach Gedo program (4 days)" },
  days: [
    { name: { ar: "دفع (Push)", en: "Push" }, rows: [
      ["Incline Chest Press", "ضغط صدر مائل", "Upper chest", "الصدر العلوي", [0, 0, 0]],
      ["Flat Chest Press", "ضغط صدر مستوي", "Mid chest", "الصدر الأوسط", [0, 0]],
      ["Lateral Raises", "رفرفة جانبية للكتف", "Side delts", "الكتف الجانبي", [0, 0, 0]],
      ["Single-Arm Triceps Pushdown", "تمديد الترايسبس بذراع واحدة بالكابل", "Triceps", "الترايسبس", [0, 0, 0]],
      ["Pec Deck Chest Fly", "فراشة الصدر (Pec Deck)", "Chest", "الصدر", [0, 0]]
    ]},
    { name: { ar: "سحب (Pull)", en: "Pull" }, rows: [
      ["Lat Pulldown - Wide Grip", "سحب علوي بقبضة عريضة", "Lats", "عرض الظهر", [0, 0, 0]],
      ["Seated Row - Wide Grip", "تجديف جلوس بقبضة عريضة", "Upper / mid back", "الظهر العلوي / الأوسط", [0, 0, 0]],
      ["Rear Delt - Reverse Grip", "رفرفة الكتف الخلفي بقبضة عكسية", "Rear delts", "الكتف الخلفي", [0, 0]],
      ["Preacher Curl", "بايسبس على المسند", "Biceps", "البايسبس", [0, 0, 0]],
      ["Traps", "هز الكتفين (الترابيس)", "Traps", "الترابيس", [0, 0]]
    ]},
    { name: { ar: "أرجل (Legs)", en: "Legs" }, rows: [
      ["Leg Extension", "فرد الركبة على الجهاز", "Quads", "الفخذ الأمامي", [0, 0]],
      ["Leg Press", "ضغط الأرجل على الجهاز", "Legs", "الرجلين", [0, 0]],
      ["Adductor Machine", "ضم الفخذ الداخلي", "Adductors", "الفخذ الداخلي", [0, 0]],
      ["Leg Curl", "ثني الفخذ الخلفي", "Hamstrings", "الفخذ الخلفي", [0, 0]],
      ["Hip Thrust", "رفعة الحوض (Hip Thrust)", "Glutes", "الأرداف", [0, 0]],
      ["Calves", "رفع السمانة", "Calves", "السمانة", [0, 0]],
      ["Core Exercise 1", "تمرين كور 1", "Core", "الكور", [0]],
      ["Core Exercise 2", "تمرين كور 2", "Core", "الكور", [0]],
      ["Core Exercise 3", "تمرين كور 3", "Core", "الكور", [0]],
      ["Core Exercise 4", "تمرين كور 4", "Core", "الكور", [0]],
      ["Wrist Curl", "ثني الرسغ", "Forearms", "الساعد", [0]],
      ["Reverse Curl", "ثني عكسي للساعد", "Forearms", "الساعد", [0]]
    ]},
    { name: { ar: "علوي (Upper)", en: "Upper" }, rows: [
      ["Incline Chest Press", "ضغط صدر مائل", "Upper chest", "الصدر العلوي", [0, 0]],
      ["Seated Row - Wide Grip", "تجديف جلوس بقبضة عريضة", "Upper / mid back", "الظهر العلوي / الأوسط", [0, 0]],
      ["Lateral Raises", "رفرفة جانبية للكتف", "Side delts", "الكتف الجانبي", [0, 0, 0]],
      ["Overhead Triceps Extension", "تمديد الترايسبس فوق الراس", "Triceps (long head)", "الترايسبس (Long Head)", [0, 0]],
      ["Seated Row - Close Grip", "تجديف جلوس بقبضة ضيقة", "Back thickness", "سمك الظهر", [0, 0]],
      ["Biceps Non-Cheat Curl", "بايسبس بدون غش (Strict)", "Biceps (long head)", "البايسبس (Long Head)", [0, 0]],
      ["Pec Deck Chest Fly", "فراشة الصدر (Pec Deck)", "Chest", "الصدر", [0, 0]]
    ]}
  ]
};
const TEMPLATES = [
  GEDO4_TEMPLATE,
  JADOO_TEMPLATE,
  { id: "fullbody", name: { ar: "Full Body (3 أيام)", en: "Full Body (3 days)" }, days: [
    { name: "Day A", rows: [["Squat", "القرفصاء", "Legs", "الرجلين", [40, 40, 40]], ["Bench Press", "ضغط الصدر على البنش", "Chest", "الصدر", [40, 40, 40]], ["Seated Row", "تجديف جلوس", "Back", "الظهر", [40, 40, 40]]] },
    { name: "Day B", rows: [["Deadlift", "الرفعة الميتة", "Back", "الظهر", [60, 60, 60]], ["Overhead Press", "ضغط الكتف فوق الراس", "Shoulders", "الكتف", [20, 20, 20]], ["Lat Pulldown", "سحب علوي", "Lats", "عرض الظهر", [45, 45, 45]]] },
    { name: "Day C", rows: [["Leg Press", "ضغط الأرجل على الجهاز", "Legs", "الرجلين", [80, 80, 80]], ["Dumbbell Curl", "بايسبس دمبل", "Biceps", "البايسبس", [10, 10, 10]], ["Triceps Pushdown", "تمديد الترايسبس بالكابل", "Triceps", "الترايسبس", [25, 25, 25]]] }
  ]},
  { id: "upperlower", name: { ar: "Upper / Lower (4 أيام)", en: "Upper / Lower (4 days)" }, days: [
    { name: "Upper A", rows: [["Bench Press", "ضغط الصدر على البنش", "Chest", "الصدر", [40, 40, 40]], ["Seated Row", "تجديف جلوس", "Back", "الظهر", [40, 40, 40]], ["Overhead Press", "ضغط الكتف فوق الراس", "Shoulders", "الكتف", [20, 20, 20]]] },
    { name: "Lower A", rows: [["Squat", "القرفصاء", "Legs", "الرجلين", [40, 40, 40]], ["Romanian Deadlift", "الرفعة الرومانية", "Hamstrings", "الفخذ الخلفي", [50, 50, 50]], ["Leg Curl", "ثني الفخذ الخلفي", "Hamstrings", "الفخذ الخلفي", [30, 30, 30]]] },
    { name: "Upper B", rows: [["Incline Dumbbell Press", "ضغط دمبل مائل", "Upper chest", "الصدر العلوي", [15, 15, 15]], ["Lat Pulldown", "سحب علوي", "Lats", "عرض الظهر", [45, 45, 45]], ["Lateral Raises", "رفرفة جانبية للكتف", "Side delts", "الكتف الجانبي", [5, 5, 5]]] },
    { name: "Lower B", rows: [["Leg Press", "ضغط الأرجل على الجهاز", "Legs", "الرجلين", [80, 80, 80]], ["Leg Extension", "فرد الركبة", "Quads", "الفخذ الأمامي", [40, 40, 40]], ["Calves", "رفع السمانة", "Calves", "السمانة", [40, 40, 40]]] }
  ]}
];
const exOf = r => ({
  id: rid("x"),
  name: r[1] ? { en: r[0], ar: r[1] } : r[0],
  muscle: r[3] ? { en: r[2], ar: r[3] } : r[2],
  weights: [...r[4]]
});
function copyTemplate(tpl, name) {
  return { id: rid("p"), name: name || tpl.name, days: tpl.days.map(d => ({ id: rid("d"), name: d.name, exercises: d.rows.map(exOf) })) };
}

// ============ Library (programs) ============
// Programs are stored on this device. The Coach Gedo program keeps its old day ids (d1..d3),
// so the sessions you already saved still match it.
function loadLib() {
  let lib = get("wl-library-v1", null);
  if (!lib) {
    const legacyProg = get("workout-program-v1", null);
    const legacyCustom = get("workout-custom-v1", {});
    const days = JADOO_TEMPLATE.days.map((d, i) => {
      const id = `d${i + 1}`;
      const base = legacyProg && legacyProg[id]
        ? legacyProg[id]
        : d.rows.map((r, j) => ({ ...exOf(r), id: `b${j}` }));
      const extra = (legacyCustom[id] || []).map(c => ({ id: c.id, name: c.name, muscle: c.muscle || "", weights: c.weights }));
      return { id, name: d.name, exercises: [...base, ...extra] };
    });
    lib = { activeId: "jadoo", programs: [{ id: "jadoo", name: JADOO_TEMPLATE.name, days }] };
    put("wl-library-v1", lib);
  }
  return lib;
}
const saveLib = lib => put("wl-library-v1", lib);
const activeProg = () => { const lib = loadLib(); return lib.programs.find(p => p.id === lib.activeId) || null; };
function findDay(dayId) {
  for (const p of loadLib().programs) {
    const d = p.days.find(x => x.id === dayId);
    if (d) return { prog: p, day: d };
  }
  return null;
}
const targetOf = prog => prog.days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.weights.length, 0), 0);

// ============ Sessions ============
const logAll = () => get("workout-log-v1", {});
const logPut = d => { recordAchievements(todayKey()); put("workout-log-v1", d); };
const savedAll = () => get("workout-saved-v1", {});
const isSaved = (date, dayId) => !!savedAll()[date]?.[dayId];
// ---- Session timing ----
// First/last tick of each exercise is recorded while logging; the session time is derived from them.
const MAX_SESSION_MIN = 180;
function markExerciseSpan(date, dayId, exId) {
  const spans = get("workout-spans-v1", {}), key = `${date}|${dayId}`;
  // A gap of over an hour since the last tick means an older, unsaved attempt: start a fresh timing block.
  const lastTick = Math.max(0, ...Object.values(spans[key] || {}).map(v => v.last));
  if (lastTick && Date.now() - lastTick > 60 * 60000) spans[key] = {};
  const s = ((spans[key] ||= {})[exId] ||= { first: Date.now(), last: 0 });
  s.last = Date.now();
  put("workout-spans-v1", spans);
}
// Called when a session is saved. Stores total minutes and minutes per exercise; null when unreliable.
// Pressing "Start workout" records the start time; saving uses the time from that press to the save.
function markWorkoutStart(date, dayId) {
  const starts = get("workout-start-v1", {}), key = `${date}|${dayId}`;
  if (hasFreshStart(date, dayId)) return;
  starts[key] = Date.now();
  put("workout-start-v1", starts);
}
function hasFreshStart(date, dayId) {
  const t = get("workout-start-v1", {})[`${date}|${dayId}`];
  return !!t && Date.now() - t <= MAX_SESSION_MIN * 60000;
}
// e.g. "الخميس 24-12-2026" / "Thursday 24-12-2026"
function fmtDayDate(date) {
  const [y, m, d] = date.split("-");
  const wd = new Date(Date.UTC(+y, +m - 1, +d)).toLocaleDateString(tr("ar-EG", "en-GB"), { weekday: "long", timeZone: "UTC" });
  return `${wd} ${d}-${m}-${y}`;
}
function finishSessionDuration(date, dayId) {
  const spans = get("workout-spans-v1", {}), key = `${date}|${dayId}`;
  const s = spans[key] || {};
  delete spans[key];
  put("workout-spans-v1", spans);
  const starts = get("workout-start-v1", {});
  const startedAt = starts[key];
  delete starts[key];
  put("workout-start-v1", starts);
  const list = Object.values(s);
  let total = list.length ? Math.round((Math.max(...list.map(v => v.last)) - Math.min(...list.map(v => v.first))) / 60000) : null;
  // The start button is more reliable than set ticks, so it wins when it is recent and valid.
  if (startedAt && Date.now() - startedAt <= MAX_SESSION_MIN * 60000) total = Math.round((Date.now() - startedAt) / 60000);
  if (total !== null && (total < 1 || total > MAX_SESSION_MIN)) total = null;
  const ex = {};
  Object.entries(s).forEach(([id, v]) => { ex[id] = Math.round((v.last - v.first) / 60000); });
  const all = get("workout-durations-v1", {});
  (all[date] ||= {})[dayId] = { total, ex };
  put("workout-durations-v1", all);
  return total;
}
// Message after a set with 10+ reps: push the weight up, or celebrate if the weight already went up.
const feedbackShown = new Set();
function giveSetFeedback(date, dayId, day, exId, si, entry, data) {
  const ex = day.exercises.find(x => x.id === exId);
  if (!ex || ex.unit === "sec") return;
  const k = `${date}|${dayId}|${exId}|${si}`;
  if (feedbackShown.has(k)) return;
  const wt = kgOf(entry);
  // Reference weight: the previous set of this exercise in this session, else the same set of the last saved session.
  const prevEntry = si > 0 ? data[date]?.[dayId]?.[`${exId}-${si - 1}`] : null;
  let prevW = prevEntry ? kgOf(prevEntry) : NaN;
  if (!(prevW > 0)) {
    const prev = lastSession(dayId, exId, date);
    const prevSet = prev?.sets.find(s => s.si === si)?.e;
    prevW = prevSet ? kgOf(prevSet) : NaN;
  }
  const g = goalWords();
  if (prevW > 0 && wt > prevW) {
    feedbackShown.add(k);
    showToast(tr(`ممتاز، ${g.up.ar} 🔥`, `Great, ${g.up.en} 🔥`), 5000, true);
  } else if (Number(entry.reps) >= 10) {
    feedbackShown.add(k);
    const cw = callWord();
    showToast(tr(`زود وزن يا ${cw.ar}، ${g.next.ar} 💪`, `Increase the weight, ${cw.en}! ${g.next.en} 💪`), 5000, true);
  }
}
function setSaved(date, dayId, v) {
  recordAchievements(todayKey());
  const s = savedAll();
  (s[date] ||= {})[dayId] = v;
  put("workout-saved-v1", s);
}
function lastSession(dayId, exId, before) {
  const data = logAll();
  const dates = Object.keys(data).filter(d => d < before).sort().reverse();
  for (const d of dates) {
    const entries = data[d]?.[dayId];
    if (!entries || !isSaved(d, dayId)) continue; // only finished, saved sessions are references
    const sets = Object.entries(entries)
      .filter(([k, e]) => keyEx(k) === exId && !e.skip && (e.reps !== "" || e.done))
      .map(([k, e]) => ({ si: keySi(k), e }))
      .sort((a, b) => a.si - b.si);
    if (sets.length) return { date: d, sets };
  }
  return null;
}
// New sets start with the last session's values, or the planned weight.
function getEntry(data, date, dayId, day, exId, si) {
  const dd = ((data[date] ||= {})[dayId] ||= {});
  const key = `${exId}-${si}`;
  if (!dd[key]) {
    const prev = lastSession(dayId, exId, date);
    const src = prev?.sets.find(s => s.si === si)?.e;
    const ex = day.exercises.find(e => e.id === exId);
    dd[key] = { reps: src ? src.reps : "", weight: src ? src.weight : (ex?.weights[si] ?? 0), u: src ? unitOf(src) : curUnit(), done: false };
  }
  return dd[key];
}
// Where the current cycle of a program starts: the latest saved first day of that program,
// or the date chosen with "Start a new cycle" if that is newer.
function cycleStart(prog) {
  const startId = prog.startDayId || (prog.days[0] && prog.days[0].id);
  const saved = savedAll();
  let latest = null;
  Object.keys(saved).forEach(date => {
    if (saved[date] && saved[date][startId] && (!latest || date > latest)) latest = date;
  });
  const manual = prog.manualStart || null;
  if (latest && manual) return latest > manual ? latest : manual;
  return latest || manual || todayKey();
}

// ============ Guide texts (Coach Gedo exercises) ============
const DESC = {
  "Incline Chest Press": { en: "Machine press on an incline that targets the upper chest. Push forward and return slowly.", ar: "ضغط على جهاز بزاوية مائلة بيشتغل الصدر العلوي. ادفع للأمام وارجع ببطء." },
  "Flat Chest Press": { en: "Machine press from a flat position that works the chest overall.", ar: "ضغط على الجهاز من وضع أفقي بيشتغل الصدر ككل." },
  "Lateral Raises": { en: "Isolates the side delts for shoulder width. Raise the arms to shoulder height without swinging.", ar: "بيعزل الكتف الجانبي عشان العرض. ارفع الدراعين لحد مستوى الكتف من غير تأرجح." },
  "Preacher Curl": { en: "Biceps curl with the upper arms on a pad to stop cheating.", ar: "بايسبس بمسند للدراع عشان ماتغشش. اثني الكوع وانزل ببطء." },
  "Leg Extension": { en: "Straightens the knee against resistance to work the quads.", ar: "بتفرد الركبة ضد المقاومة وبتشتغل الفخذ الأمامي." },
  "Adductors": { en: "Squeezes the legs together to work the inner thighs.", ar: "بتقرّب الرجلين لبعض وبتشتغل الفخذ الداخلي." },
  "Pallof Press": { en: "Cable anti-rotation exercise for the core. Resist the twist and keep hips and shoulders still.", ar: "تمرين كابل للكور ومقاومة الدوران. خلّي الكتف والحوض ثابتين." },
  "Reverse Wrist Curl": { en: "Forearm exercise for the wrist extensors. Palms face down, lift slowly.", ar: "تمرين للساعد بيقوي عضلات ظهر الكف. الكف لتحت وارفع ببطء." },
  "Lat Pulldown - Wide Grip": { en: "Pull the wide bar down to upper chest to work the lats.", ar: "اسحب البار العريض لحد أعلى الصدر عشان الضهر الجانبي." },
  "T-Bar Row - Wide Grip": { en: "Pull the handle toward your body to work the middle back.", ar: "اسحب المقبض ناحية جسمك بيشتغل منتصف الضهر." },
  "Traps": { en: "Shrug the shoulders straight up. Lower slowly with no circles.", ar: "ارفع الكتفين لفوق بيشتغل الترابيس. انزل ببطء." },
  "Rear Delt - Reverse Grip": { en: "Open the arms backward to work the rear delts.", ar: "افتح الدراعين لورا بيشتغل الكتف الخلفي." },
  "Triceps Pushdown": { en: "Push the cable down with the elbows fixed at your sides.", ar: "ادفع الكابل لتحت والكوعين ثابتين جنب الجسم." },
  "Leg Curl": { en: "Curl the knees against resistance to work the hamstrings.", ar: "اثني الركبة ضد المقاومة بيشتغل الفخذ الخلفي." },
  "Calves": { en: "Raise the heels on the balls of the feet.", ar: "ارفع الكعبين وانت واقف على مشط الرجل بيشتغل السمانة." },
  "Flat Chest Fly": { en: "Open the arms wide, then bring them together in front of the chest.", ar: "افتح الدراعين، وقرّبهم قدام الصدر مع ثني بسيط في الكوع." },
  "Seated Row - Wide Grip": { en: "Pull the handle to your body while squeezing the shoulder blades together.", ar: "اسحب المقبض لجسمك وانت بتضم لوحي الكتف لبعض." },
  "Seated Row - Close Grip": { en: "Pull the handle toward your stomach with the elbows close to the body.", ar: "اسحب المقبض لناحية البطن والكوعين قريبين من الجسم." },
  "Overhead Triceps Extension": { en: "Lower the weight behind your head and extend back up.", ar: "نزّل الوزن ورا الراس وافرد لفوق." },
  "Incline Non-Cheat Curl": { en: "Strict biceps curl on an incline bench.", ar: "بايسبس بالتحكم على بنش مائل عشان مفيش تأرجح." }
};

// ============ State ============
let view = "dashboard";        // day | history | programs | editor | guide
let curDay = null;       // day id inside the active program
// "date|dayId" while today's day is open in preview (view-only, nothing recorded). Memory only, never saved.
let previewKey = null;
let editId = null;       // program id open in the editor
let exportOpen = false;
let backupOpen = false, importOpen = false;

// ============ Timer ============
let timerDefault = get("workout-timer-default", 240);
const timer = { left: timerDefault, running: false, handle: null, endAt: 0, notified: false };
const TIMER_STATE_KEY = "workout-timer-state";
let timerZoom = get("workout-timer-zoom", 1);
let audioCtx = null, ringNodes = [];
function getAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  } catch (e) { return null; }
}
function playBeep() {
  const ctx = getAudio();
  if (!ctx) return;
  for (let i = 0; i < 5; i++) {
    const start = ctx.currentTime + i * 4;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "square"; osc.frequency.value = 1000;
    gain.gain.setValueAtTime(1, start);
    gain.gain.setValueAtTime(1, start + 2.9);
    gain.gain.linearRampToValueAtTime(0, start + 3);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(start); osc.stop(start + 3);
    ringNodes.push(osc);
  }
  $("tStopSound").style.display = "inline-block";
  setTimeout(() => { $("tStopSound").style.display = "none"; }, 20000);
}
function stopBeep() {
  ringNodes.forEach(o => { try { o.stop(); } catch (e) {} });
  ringNodes = [];
  $("tStopSound").style.display = "none";
  if (navigator.vibrate) navigator.vibrate(0);
}
const fmt = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
function parseTime(str) {
  const s = str.trim();
  if (s.includes(":")) { const [m, sec] = s.split(":"); return (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0); }
  return Math.round((parseFloat(s) || 0) * 60);
}
function setTimerDefault(sec) {
  timerDefault = Math.min(Math.max(Math.round(sec), 10), 3600);
  put("workout-timer-default", timerDefault);
  $("tMinutes").value = +(timerDefault / 60).toFixed(2);
}
function updateTimerUI() {
  syncTimerLeft();
  $("tDisplay").value = fmt(timer.left);
  if ($("tShowTime")) $("tShowTime").textContent = fmt(timer.left);
  $("tDisplay").classList.toggle("zero", timer.left === 0);
  $("tToggle").textContent = timer.running ? tr("إيقاف", "Pause") : tr("ابدأ", "Start");
  $("tReset").textContent = tr("إعادة", "Reset");
  $("tUnit").textContent = tr("دقيقة", "min");
  $("tStopSound").textContent = "🔕 " + tr("إيقاف الصوت", "Stop sound");
}
// The timer stores its END time, not a counter, so it keeps running
// while the app is closed or the phone is off.
function syncTimerLeft() {
  if (timer.running) timer.left = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
}
function saveTimerState() {
  put(TIMER_STATE_KEY, { running: timer.running, endAt: timer.endAt, left: timer.left, notified: timer.notified });
}
function notifyTimerDone() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const title = tr("انتهت فترة الراحة ⏱", "Rest time is over ⏱");
  const n = profileOf().name;
  const opts = { body: tr(`${n ? n + "، " : ""}يلا نكمل التمرين 💪`, `${n ? n + ", " : ""}time for the next set 💪`), icon: "icons/icon-192-v2.png", tag: "gedo-timer" };
  if (navigator.serviceWorker) {
    navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(title, opts))
      .catch(() => new Notification(title, opts));
  } else {
    new Notification(title, opts);
  }
}
function finishTimer(withSound) {
  clearInterval(timer.handle); timer.handle = null;
  timer.running = false; timer.left = 0; timer.endAt = 0;
  if (!timer.notified) {
    timer.notified = true;
    notifyTimerDone();
    if (withSound) {
      if (navigator.vibrate) navigator.vibrate([3000, 1000, 3000, 1000, 3000]);
      playBeep();
    }
  }
  saveTimerState();
  updateTimerUI();
}
let timerSaveTick = 0;
function tickTimer() {
  syncTimerLeft();
  // Persist state every 5s instead of every tick (localStorage writes are synchronous).
  if (++timerSaveTick >= 5) { timerSaveTick = 0; saveTimerState(); }
  if (timer.left === 0) finishTimer(true);
  else updateTimerUI();
}
function stopTimer() {
  syncTimerLeft();
  clearInterval(timer.handle); timer.handle = null;
  timer.running = false; timer.endAt = 0;
  saveTimerState();
  updateTimerUI();
}
function startTimer() {
  if (timer.running) return;
  if (timer.left === 0) timer.left = timerDefault;
  timer.notified = false;
  timer.running = true;
  timer.endAt = Date.now() + timer.left * 1000;
  clearInterval(timer.handle);
  timer.handle = setInterval(tickTimer, 1000);
  saveTimerState();
  updateTimerUI();
}
// Runs when the app loads or comes back to the front: finishes a timer whose time already passed.
function resumeTimer() {
  if (!timer.running) return;
  // Came back after the time ended: ring now, since the user is here to hear it.
  if (Date.now() >= timer.endAt) { finishTimer(true); return; }
  clearInterval(timer.handle);
  timer.handle = setInterval(tickTimer, 1000);
  updateTimerUI();
}
function restoreTimer() {
  const s = get(TIMER_STATE_KEY, null);
  if (!s) return;
  timer.notified = !!s.notified;
  if (s.running && s.endAt) {
    timer.running = true;
    timer.endAt = s.endAt;
    timer.left = s.left;
    resumeTimer();
  } else if (typeof s.left === "number") {
    timer.left = s.left;
  }
  updateTimerUI();
}
function resetTimer() { stopTimer(); timer.left = timerDefault; timer.notified = false; updateTimerUI(); }
$("tToggle").addEventListener("click", () => {
  getAudio();
  if (!timer.running && "Notification" in window && Notification.permission === "default") Notification.requestPermission();
  timer.running ? stopTimer() : startTimer();
});
$("tReset").addEventListener("click", resetTimer);
$("tPlus").addEventListener("click", () => { if (timer.running) timer.endAt += 30000; else timer.left += 30; updateTimerUI(); });
$("tMinus").addEventListener("click", () => {
  if (timer.running) { timer.endAt -= 30000; syncTimerLeft(); if (timer.left === 0) { finishTimer(true); return; } }
  else timer.left = Math.max(0, timer.left - 30);
  updateTimerUI();
});
$("tStopSound").addEventListener("click", stopBeep);
$("tDisplay").addEventListener("change", () => {
  if (timer.running) { updateTimerUI(); return; }
  const typed = Math.min(Math.max(parseTime($("tDisplay").value), 0), 3600);
  if (typed > 0) setTimerDefault(typed);
  timer.left = typed > 0 ? timerDefault : 0;
  updateTimerUI();
});
$("tMinutes").addEventListener("change", () => {
  if (timer.running) return;
  const m = parseFloat($("tMinutes").value);
  if (m > 0) setTimerDefault(m * 60);
  resetTimer();
});

// ============ Floating timer: drag it by the grip ============
const timerEl = document.querySelector(".timer");
const grip = $("tGrip");
grip.textContent = "⠿ " + tr("اسحبني لأي مكان", "Drag me anywhere");
// Keeps the timer inside the screen.
// Positions are kept in SCREEN pixels. With CSS zoom on the timer, its left/top are scaled too, so divide by the zoom.
const timerScreenPos = () => ({ x: (parseFloat(timerEl.style.left) || 0) * timerZoom, y: (parseFloat(timerEl.style.top) || 0) * timerZoom });
function placeTimer(x, y) {
  const r = timerEl.getBoundingClientRect();
  const maxX = Math.max(4, window.innerWidth - r.width - 4);
  const maxY = Math.max(4, window.innerHeight - r.height - 4);
  const sx = Math.min(Math.max(4, x), maxX), sy = Math.min(Math.max(4, y), maxY);
  timerEl.style.left = (sx / timerZoom) + "px";
  timerEl.style.top = (sy / timerZoom) + "px";
}
const savedPos = get("workout-timer-pos", null);
if (savedPos) placeTimer(savedPos.x, savedPos.y);
else placeTimer((window.innerWidth - timerEl.offsetWidth) / 2, window.innerHeight - timerEl.offsetHeight - 12);
let dragOffset = null;
grip.addEventListener("pointerdown", e => {
  const r = timerEl.getBoundingClientRect();
  dragOffset = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  grip.setPointerCapture(e.pointerId);
  e.preventDefault();
});
grip.addEventListener("pointermove", e => {
  if (!dragOffset) return;
  placeTimer(e.clientX - dragOffset.dx, e.clientY - dragOffset.dy);
});
grip.addEventListener("pointerup", () => {
  if (!dragOffset) return;
  dragOffset = null;
  put("workout-timer-pos", timerScreenPos());
});
grip.addEventListener("pointercancel", () => { dragOffset = null; });
window.addEventListener("resize", () => { const p = timerScreenPos(); placeTimer(p.x, p.y); });

// ============ Timer zoom (user-controlled size) ============
function setTimerZoom(z) {
  const p = timerScreenPos();
  timerZoom = Math.min(1.8, Math.max(0.6, +z.toFixed(2)));
  put("workout-timer-zoom", timerZoom);
  timerEl.style.setProperty("--tscale", timerZoom);
  placeTimer(p.x, p.y);
}
timerEl.style.setProperty("--tscale", timerZoom);
$("tZoomIn").addEventListener("click", () => setTimerZoom(timerZoom + 0.1));
$("tZoomOut").addEventListener("click", () => setTimerZoom(timerZoom - 0.1));

// ============ Hide / show the timer ============
function setTimerHidden(hidden) {
  timerEl.classList.toggle("hidden", hidden);
  $("tShow").style.display = hidden ? "block" : "none";
  put("workout-timer-hidden", hidden);
}
$("tHide").addEventListener("click", () => setTimerHidden(true));
// Collapsed timer button: drag it anywhere on the screen. A short tap still opens the timer.
const tShowEl = $("tShow");
tShowEl.style.touchAction = "none";
function placeBubble(x, y) {
  const w = tShowEl.offsetWidth || 120, h = tShowEl.offsetHeight || 48;
  const sx = Math.min(Math.max(4, x), Math.max(4, window.innerWidth - w - 4));
  // Keep it above the bottom navigation bar, so it can never slide under it.
  const sy = Math.min(Math.max(4, y), Math.max(4, window.innerHeight - h - 90));
  tShowEl.style.left = sx + "px";
  tShowEl.style.top = sy + "px";
  tShowEl.style.bottom = "auto";
}
const savedBubble = get("workout-bubble-pos", null);
if (savedBubble) placeBubble(savedBubble.x, savedBubble.y);
let bubbleDrag = null, bubbleMoved = false;
tShowEl.addEventListener("pointerdown", e => {
  const r = tShowEl.getBoundingClientRect();
  bubbleDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY };
  bubbleMoved = false;
  if (tShowEl.setPointerCapture) tShowEl.setPointerCapture(e.pointerId);
});
tShowEl.addEventListener("pointermove", e => {
  if (!bubbleDrag) return;
  if (!bubbleMoved && Math.hypot(e.clientX - bubbleDrag.x0, e.clientY - bubbleDrag.y0) < 8) return;   // small wobble is still a tap
  bubbleMoved = true;
  placeBubble(e.clientX - bubbleDrag.dx, e.clientY - bubbleDrag.dy);
});
tShowEl.addEventListener("pointerup", () => {
  if (!bubbleDrag) return;
  bubbleDrag = null;
  if (bubbleMoved) { const r = tShowEl.getBoundingClientRect(); put("workout-bubble-pos", { x: r.left, y: r.top }); }
});
tShowEl.addEventListener("pointercancel", () => { bubbleDrag = null; });
tShowEl.addEventListener("click", () => { if (!bubbleMoved) setTimerHidden(false); });   // runs after pointerup, so a drag does not open the timer
window.addEventListener("resize", () => { const p = get("workout-bubble-pos", null); if (p) placeBubble(p.x, p.y); });
setTimerHidden(get("workout-timer-hidden", false));
$("tMinutes").value = +(timerDefault / 60).toFixed(2);

// ============ Cardio ============
let cardio = get("workout-cardio", { before: 10, after: 25 });
function renderCardio() {
  $("cardioNote").innerHTML = `🏃 ${tr("كارديو", "Cardio")}: ${tr("قبل", "before")} <input class="cardio-field" type="number" min="0" max="120" step="5" data-cardio="before" value="${cardio.before}"> ${tr("دقيقة", "min")} · ${tr("بعد", "after")} <input class="cardio-field" type="number" min="0" max="120" step="5" data-cardio="after" value="${cardio.after}"> ${tr("دقيقة", "min")}`;
}
$("cardioNote").addEventListener("change", e => {
  const k = e.target.dataset.cardio;
  if (!k) return;
  cardio[k] = Math.min(Math.max(parseInt(e.target.value, 10) || 0, 0), 120);
  put("workout-cardio", cardio);
  renderCardio();
});

// ============ Shared UI bits ============
function card(title, text, buttons = []) {
  return `<div class="card lock-card"><div class="lock-title">${title}</div>${text ? `<p>${text}</p>` : ""}${buttons.map(b => `<button class="${b.cls}" ${b.attr}>${b.label}</button>`).join("")}</div>`;
}
function goBtn(label, attr) { return { label, attr, cls: "btn primary" }; }

// ============ Views ============
// Adds or removes the last set of an exercise in the active program.
function changeSets(exId, delta) {
  const lib = loadLib();
  const prog = lib.programs.find(p => p.id === lib.activeId);
  const day = prog && prog.days.find(d => d.id === curDay);
  const ex = day && day.exercises.find(e => e.id === exId);
  if (!ex) return;
  if (delta > 0 && ex.weights.length < 10) ex.weights.push(ex.weights[ex.weights.length - 1] ?? 0);
  else if (delta < 0 && ex.weights.length > 1) ex.weights.pop();
  saveLib(lib);
  refreshAll();
}

// Shows one set as "weight kg x reps", or "weight kg x seconds" for time-based exercises.
// The day to play next: the day after the latest saved day, or the chosen start day.
function nextDayFor(prog) {
  const saved = savedAll();
  for (const date of Object.keys(saved).sort().reverse()) {
    const idx = prog.days.findIndex(d => saved[date] && saved[date][d.id]);
    if (idx >= 0) return prog.days[(idx + 1) % prog.days.length];
  }
  return prog.days.find(d => d.id === prog.startDayId) || prog.days[0];
}
// Notes per exercise: { date: { dayId: { exerciseId: text } } }
const exNotesAll = () => get("wl-exnotes-v1", {});
// The latest note written for this exercise before the given date.
// Notes the user chose NOT to remind about (still kept in History).
const exNoRemindAll = () => get("wl-exnote-noremind-v1", {});
function lastExNote(dayId, exId, before) {
  const all = exNotesAll(), skip = exNoRemindAll();
  const dates = Object.keys(all).filter(d => d < before).sort().reverse();
  for (const d of dates) {
    const text = all[d] && all[d][dayId] && all[d][dayId][exId];
    if (skip[d] && skip[d][dayId] && skip[d][dayId][exId]) continue;
    if (text && text.trim()) return { date: d, text };
  }
  return null;
}
const fmtMMSS = sec => `${Math.floor(sec / 60)}:${pad(sec % 60)}`;
// Accepts "1:30" (min:sec) or "90" (seconds). Returns seconds.
function parseDuration(str) {
  const t = String(str).trim();
  if (t.includes(".")) return Math.round(parseFloat(t) * 60);
  if (t.includes(":")) { const [m, sec] = t.split(":"); return (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0); }
  return Math.round(parseFloat(t) || 0);
}
// Units: each set keeps the unit it was entered in (u: "kg" | "lb"). Comparisons always use kg.
const LB_TO_KG = 0.45359237;
const UNIT_KEY = "wl-unit-v1";
const curUnit = () => (get(UNIT_KEY, "kg") === "lb" ? "lb" : "kg");
const unitOf = e => (e && e.u === "lb" ? "lb" : "kg");
const kgOf = e => (Number(e && e.weight) || 0) * (unitOf(e) === "lb" ? LB_TO_KG : 1);
// The other unit, shown as the nearest whole number (.5 goes down). Display only: the saved value is never changed.
const otherLabel = e => {
  const v = Number(e && e.weight) || 0;
  if (!v) return "";
  const nearest = x => { const r = Math.round(x * 1000) / 1000, f = Math.floor(r); return r - f === 0.5 ? f : Math.round(r); };
  return unitOf(e) === "lb" ? `${nearest(v * LB_TO_KG)} kg` : `${nearest(v / LB_TO_KG)} lb`;
};
// Numbers are coerced first, so a tampered backup cannot inject markup through a set's values.
const fmtSet = (ex, e) => {
  const w = Number(e.weight) || 0, r = Number(e.reps) || 0;
  return ex && ex.unit === "sec"
    ? `${w}${unitOf(e)} × ${r ? fmtMMSS(r) : "—"}`
    : `${w}${unitOf(e)}${otherLabel(e) ? ` (${otherLabel(e)})` : ""} × ${r || "—"}`;
};

function renderDay() {
  const c = $("content");
  const prog = activeProg();
  if (!prog) {
    c.innerHTML = card(tr("اختار برنامج الأول", "Choose a program first"),
      tr("ادخل على البرامج واختار البرنامج اللي بتدرب عليه.", "Open Programs and pick the program you train with."),
      [goBtn(tr("روح للبرامج", "Go to Programs"), 'data-go="programs"')]);
    return;
  }
  if (!prog.days.length) {
    c.innerHTML = card(tr("البرنامج فاضي", "Program is empty"), tr("ضيف يوم من تعديل البرنامج.", "Add a day in the program editor."),
      [goBtn(tr("تعديل البرنامج", "Edit program"), `data-editprog="${prog.id}"`)]);
    return;
  }
  if (!prog.days.find(d => d.id === curDay)) curDay = nextDayFor(prog).id;
  const day = prog.days.find(d => d.id === curDay);
  const date = $("dateInput").value;

  if (date > todayKey()) {
    c.innerHTML = card(tr("التاريخ ده في المستقبل", "This date is in the future"),
      tr(`مينفعش تسجل تمرين في ${date}. اختار النهارده أو تاريخ قبله.`, `You can't log a workout for ${date}. Pick today or an earlier date.`));
    return;
  }
  // Today already has a saved workout: the screen stays open for looking only (any day of the program).
  const preview = date === todayKey() && previewKey === `${date}|${curDay}`;
  const viewOnly = preview || (date === todayKey() && prog.days.some(d => isSaved(date, d.id)));
  if (date === todayKey() && !viewOnly && !isSaved(date, curDay) && !hasFreshStart(date, curDay)) {
    // The start screen lets you pick any day of the program, not only the next one in the cycle.
    const pick = prog.days.map(d => ({ cls: d.id === curDay ? "btn primary" : "btn small", attr: `data-gate-day="${esc(d.id)}"`, label: esc(L(d.name)) }));
    c.innerHTML = card(esc(L(day.name)),
      tr("اختار اليوم اللي هتتمرن فيه، وبعدين اضغط ابدأ التمرين.", "Choose the day you are training, then press Start workout."),
      [...pick, goBtn(`▶ ${tr("ابدأ التمرين", "Start workout")}`, "data-start-here"),
       { label: `👁 ${tr("عرض فقط", "View only")}`, attr: "data-preview-day", cls: "btn small" }]);
    return;
  }
  if (!viewOnly && isSaved(date, curDay)) {
    c.innerHTML = card(`🔒 ${esc(L(day.name))}`,
      tr(`اليوم ده (${date}) اتسجل وتم حفظه في السجل.`, `This day (${date}) was saved to history.`) + "<br>" +
      tr("لو عايز تسجله من تاني، امسحه من السجل الأول، أو اسمح بالتعديل.", "To record it again, delete it from History first, or allow editing."),
      [goBtn(tr("روح للسجل", "Go to History"), 'data-go="history"'),
       { label: armed(`unlock|${date}|${curDay}`) ? tr("🔓 اضغط تاني للتأكيد", "🔓 Tap again to confirm") : tr("🔓 اسمح بالتعديل", "🔓 Allow editing"), attr: "data-unlock", cls: "btn muted" }]);
    return;
  }

  const data = logAll();
  let totalSets = 0, doneSets = 0, skippedSets = 0, html = `<div class="section-title">${esc(L(day.name))} · ${esc(L(prog.name))}</div>`;
  day.exercises.forEach((ex, idx) => {
    const prev = lastSession(curDay, ex.id, date);
    const info = ex.desc || DESC[enOf(ex.name)];
    html += `<div class="exercise"><div class="ex-head"><span class="ex-name">${idx + 1}. ${esc(L(ex.name))}</span><span class="muscle">${esc(L(ex.muscle))}</span></div>`;
    if (prev) html += `<button class="btn small" data-repeat="${ex.id}" style="margin:6px 0 0">↻ ${tr("نفس اللي فات", "Same as last time")}</button>`;
    if (info) html += `<details class="desc"><summary>ℹ ${tr("شرح التمرين", "Exercise guide")}</summary><div>${esc(L(info))}</div></details>`;
    if (prev) html += `<div class="last">${tr("آخر مرة", "Last")} (${prev.date}): ${prev.sets.map(s => fmtSet(ex, s.e)).join(" | ")}</div>`;
    const prevNote = lastExNote(curDay, ex.id, date);
    if (prevNote) html += `<div class="last">📝 ${tr("ملاحظة من", "Note from")} ${prevNote.date}: ${esc(prevNote.text)}</div>`;
    const todayNote = esc((((exNotesAll()[date] || {})[curDay]) || {})[ex.id] || "");
    // Collapsible note: closed when empty, shows a one-line preview when it has text.
    const notePreview = todayNote ? esc(String(todayNote).replace(/\s+/g, " ").slice(0, 40)) : "";
    const noRemind = !!((((exNoRemindAll()[date] || {})[curDay]) || {})[ex.id]);
    html += `<details class="ex-note-wrap"${todayNote ? " open" : ""}><summary class="ex-note-sum">📝 ${tr("ملاحظة", "Note")}${notePreview ? `: <span class="ex-note-prev">${notePreview}</span>` : ""}</summary>
      <label class="ex-remember"><input type="checkbox" data-exremember="${ex.id}" ${noRemind ? "" : "checked"}> ${tr("افتكرني بيها في الجلسة الجاية", "Remind me of this next time")}</label><textarea class="ex-note" data-exnote="${ex.id}" rows="2" placeholder="${tr("ملاحظة على التمرين ده", "Note for this exercise")}" style="margin-top:8px;font-size:1rem;font-weight:400;resize:none;overflow:hidden;white-space:pre-wrap;width:100%;box-sizing:border-box;line-height:1.5;font-family:inherit;min-height:44px;">${esc(todayNote)}</textarea></details>`;
    ex.weights.forEach((w, si) => {
      const e = getEntry(data, date, curDay, day, ex.id, si);
      if (e.skip) skippedSets++; else totalSets++;
      if (e.done) doneSets++;
      html += `<div class="set-row ${e.skip ? "skipped" : ""}">
        <button type="button" class="set-label ${e.skip ? "skip-on" : ""}" data-skip="${ex.id}" data-si="${si}" title="${tr("اضغط للتخطي لو مش هتعمل المجموعة دي", "Tap to skip if you won't do this set")}">${tr("مجموعة", "Set")} ${si + 1}</button>
        <label>${tr("الوزن", "Weight")} <button type="button" class="unit-toggle" data-unit-toggle data-ex="${ex.id}" data-si="${si}">${unitOf(e)} ⇄</button><input type="number" step="0.5" inputmode="decimal" value="${e.weight}" data-field="weight" data-ex="${ex.id}" data-si="${si}"></label>
        <label>${ex.unit === "sec" ? tr("الثواني", "Seconds") : tr("التكرار", "Reps")}${ex.unit === "sec"
            ? `<input type="text" inputmode="numeric" value="${e.reps ? fmtMMSS(e.reps) : ""}" list="durList" placeholder="0:30" data-field="reps" data-time="1" data-ex="${ex.id}" data-si="${si}">`
            : `<input type="number" inputmode="numeric" value="${e.reps}" placeholder="—" data-field="reps" data-ex="${ex.id}" data-si="${si}">`}</label>
        <button class="check ${e.done ? "on" : ""}" data-check="${ex.id}" data-si="${si}" aria-label="Done">✓</button>
      </div>`;
    });
    html += `<div class="actions"><button class="btn small" data-move="${ex.id}" data-dir="-1">▲ ${tr("أعلى", "up")}</button><button class="btn small" data-move="${ex.id}" data-dir="1">▼ ${tr("أسفل", "down")}</button>${ex.weights.length < 10 ? `<button class="btn small" data-addset="${ex.id}">+ ${tr("مجموعة", "set")}</button>` : ""}${ex.weights.length > 1 ? `<button class="btn small danger" data-remset="${ex.id}">− ${tr("آخر مجموعة", "last set")}</button>` : ""}</div>`;
    html += `</div>`;
  });
  html += `<div class="summary">${tr(`تم ${doneSets} من ${totalSets} مجموعة`, `${doneSets} of ${totalSets} sets done`)}${skippedSets ? ` · ${tr(`متخطاة ${skippedSets}`, `${skippedSets} skipped`)}` : ""}</div>`;
  html += `<div class="card"><h2>${tr("ملاحظات الجلسة", "Session notes")}</h2><textarea id="sessNote" style="min-height:90px" placeholder="${tr("نوم، إحساس، وجع...", "sleep, how you felt, pain...")}">${String(((get("wl-notes-v1", {})[date] || {})[curDay]) || "").replace(/</g, "&lt;")}</textarea></div>`;
  html += `<button class="btn primary" data-save>${tr("💾 احفظ التمرين في السجل", "💾 Save workout to history")}</button><div class="msg" id="saveMsg"></div>`;
  html += `<details class="add"><summary>${tr("+ إضافة تمرين لهذا اليوم", "+ Add exercise to this day")}</summary>
    <div class="form">
      <label>${tr("اسم التمرين", "Exercise name")}<input type="text" id="newName"></label>
      <label>${tr("الاسم بالعربي", "Arabic name")}<input type="text" id="newNameAr"></label>
      <label>${tr("العضلة", "Muscle")}<input type="text" id="newMuscle"></label>
      <label>${tr("عدد المجموعات", "Number of sets")}<input type="number" id="newSets" min="1" max="10" value="2" inputmode="numeric"></label>
      <label>${tr("الوزن (كجم) لكل مجموعة", "Weight (kg) per set")}<input type="number" id="newWeight" step="0.5" inputmode="decimal" value="0"></label>
      <label>${tr("نوع التمرين", "Exercise type")}<select id="newUnit" style="padding:10px;border-radius:8px;background:var(--input);color:var(--text);border:1px solid var(--border)"><option value="reps">${tr("تكرارات", "Reps")}</option><option value="sec">${tr("وقت (ثواني)", "Time (seconds)")}</option></select></label>
      <button class="btn primary" data-add>${tr("إضافة", "Add")}</button>
      <div class="msg" id="addMsg"></div>
    </div></details>`;
  html += `<button class="btn muted" data-reset>${armed(`reset|${date}|${curDay}`) ? tr("اضغط تاني للتأكيد", "Tap again to confirm") : tr("امسح تسجيل اليوم ده لهذا التاريخ", "Clear this day for this date")}</button>`;
  if (preview) {
    html = `<div class="backup-warn" style="border-color:rgba(96,165,250,.6);background:rgba(96,165,250,.1);">👁️ ${tr("وضع العرض: التمرين لسه ما اتبدأش، ومفيش حاجة هتتسجل.", "Preview: the workout has not started, nothing is being recorded.")} <button class="btn small primary" data-start-here>▶ ${tr("ابدأ التمرين", "Start workout")}</button></div>` + html;
  } else if (viewOnly) {
    html = `<div class="backup-warn" style="border-color:rgba(96,165,250,.6);background:rgba(96,165,250,.1);">👁️ ${tr("عرض فقط: تمرين النهارده اتسجل خلاص. تقدر تشوف تمارين أي يوم، من غير ما تعدّل.", "View only: today's workout is already saved. You can look at any day's exercises without changing them.")}${isSaved(date, curDay) ? ` <button class="btn small" data-unlock>${armed(`unlock|${date}|${curDay}`) ? tr("🔓 اضغط تاني للتأكيد", "🔓 Tap again to confirm") : tr("🔓 اسمح بالتعديل", "🔓 Allow editing")}</button>` : ""}</div>` + html;
  }
  c.innerHTML = html;
  c.classList.toggle("view-only", viewOnly);
  attachAddFormAutocomplete();
}

// Groups the saved sessions of a program into cycles.
// A cycle starts with the first day and ends once every day of the program has been saved.
function cycleInfo(prog) {
  const saved = savedAll();
  const startId = prog.startDayId || (prog.days[0] && prog.days[0].id);
  const sessions = [];
  Object.keys(saved).sort().forEach(date => {
    if (prog.cycleReset && date < prog.cycleReset) return;
    prog.days.forEach(day => { if (saved[date] && saved[date][day.id]) sessions.push({ date, day }); });
  });
  let active = null, lastDone = null;
  sessions.forEach(({ date, day }) => {
    if (!active || (day.id === startId && active.byDay[startId])) active = { byDay: {} };
    active.byDay[day.id] = date;
    if (prog.days.every(d => active.byDay[d.id])) { lastDone = active; active = null; }
  });
  return { active, lastDone, startId };
}
// Clear summary card for the current (or last completed) cycle.
function cycleCard(prog) {
  const data = logAll();
  const { active, lastDone, startId } = cycleInfo(prog);
  const cyc = active || lastDone;
  const startDay = prog.days.find(d => d.id === startId) || prog.days[0];
  const title = active ? tr("الدورة الجارية", "Current cycle")
    : lastDone ? tr("الدورة الأخيرة اكتملت ✅", "Last cycle completed ✅")
    : tr("مفيش دورة بدأت لسه", "No cycle started yet");
  let html = `<div class="card"><h2>${title}</h2>`;
  if (!cyc) {
    html += `<div class="sub">${tr(`ابدأ بأول يوم: ${esc(L(startDay.name))}`, `Start with the first day: ${esc(L(startDay.name))}`)}</div></div>`;
    return html;
  }
  const dates = Object.values(cyc.byDay).sort();
  html += `<div class="sub">${tr("من", "From")} ${dates[0]} ${tr("إلى", "to")} ${dates[dates.length - 1]}</div>`;
  let total = 0, planned = 0;
  prog.days.forEach(day => {
    const dd = cyc.byDay[day.id];
    const dayEntries = (dd && data[dd] && data[dd][day.id]) || {};
    const skipped = Object.values(dayEntries).filter(e => e.skip).length;   // skipped sets are not part of the plan
    const pl = day.exercises.reduce((a, e) => a + e.weights.length, 0) - skipped;
    const done = dd ? Object.values(dayEntries).filter(e => e.done).length : 0;
    total += done;
    planned += pl;
    html += `<div class="vol-row"><span>${dd ? "✅" : "⬜"} ${esc(L(day.name))}</span><span>${dd ? dd + " · " : ""}${done} / ${pl} ${tr("مجموعة", "sets")}</span></div>`;
  });
  const pct = Math.min(100, Math.round((total / (planned || 1)) * 100));
  html += `<div class="vol-bar"><span style="width:${pct}%"></span></div>`;
  html += `<div class="vol-row"><strong>${tr("إجمالي الدورة", "Cycle total")}</strong><strong>${total} / ${planned}</strong></div>`;
  if (active) html += `<div class="sub">${tr("الخطوة الجاية", "Next up")}: ${esc(L(nextDayFor(prog).name))}</div>`;
  else html += `<div class="sub">${tr("الدورة الجاية هتبدأ بـ", "Next cycle starts with")}: ${esc(L(startDay.name))}</div>`;
  return html + `</div>`;
}
// Every key the app stores. A backup is exactly these keys, copied as they are.
const BACKUP_KEYS = [
  "wl-library-v1", "workout-log-v1", "workout-saved-v1", "wl-order-v1", "wl-measures-v1", "wl-ach-v1", "workout-durations-v1",
  "wl-ui-v1", "wl-snap-v1", "wl-exnotes-v1", "wl-notes-v1", "wl-custom-exercises-v1", "wl-pr-v1", "wl-profile-v1", "wl-exnote-noremind-v1",
  "workout-timer-default", "workout-timer-hidden", "workout-timer-pos", "workout-timer-zoom", "workout-cardio", "workout-lang"
];
function buildBackup() {
  const data = {};
  BACKUP_KEYS.forEach(k => { const v = localStorage.getItem(k); if (v !== null) data[k] = v; });
  return JSON.stringify({ app: "gedo-fit", version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}
// The backup as a Markdown file: a short summary, then the JSON inside a code block.
function buildBackupMarkdown() {
  const json = buildBackup();
  const data = JSON.parse(json).data;
  const parseStored = (k, f) => { try { return JSON.parse(data[k]); } catch (e) { return f; } };
  const saved = parseStored("workout-saved-v1", null) || {};
  let sessions = 0;
  Object.values(saved).forEach(day => { sessions += Object.values(day || {}).filter(Boolean).length; });
  const lib = parseStored("wl-library-v1", null) || {};
  const measures = (parseStored("wl-measures-v1", null) || []).length;
  return "# GEDO FIT backup\n\n"
    + "Exported: " + todayKey() + "\n\n"
    + "- Programs: " + (lib.programs || []).length + "\n"
    + "- Saved days: " + sessions + "\n"
    + "- Measurements: " + measures + "\n\n"
    + "To restore: open the app, go to History, press \"Restore a backup\", and paste this whole file (or only the JSON inside the code block).\n\n"
    + "```json\n" + json + "\n```\n";
}
// Takes the JSON out of a Markdown backup, or uses the text as it is.
function extractBackupJson(text) {
  const m = text.match(/```json\s*([\s\S]*?)```/);
  return (m ? m[1] : text).trim();
}
let historyFilter = "all";
function renderHistory() {
  // Keep the sessions the user has open open after a re-render.
  const openNow = new Set([...document.querySelectorAll("details.session[open]")].map(x => x.dataset.sess));
  const prog = activeProg();
  let html = `<button class="btn primary" data-go="day">🏋️ ${tr("رجوع للتمرين", "Back to workout")}</button>`;
  if (prog) html += cycleCard(prog);
  else html += `<div class="sub">${tr("اختار برنامج نشط عشان تشوف الدورة.", "Pick an active program to see the cycle.")}</div>`;
  html += `<button class="btn" data-newweek>🔄 ${tr("ابدأ دورة جديدة من النهارده", "Start a new cycle from today")}</button>`;
  html += `<div class="card"><h2>${tr("النسخة الاحتياطية", "Backup")}</h2>
    <div class="sub">${tr("كل بياناتك على الموبايل ده بس. خد نسخة كل أسبوع.", "Your data lives on this phone only. Save a backup every week.")}</div>
      <div class="backup-warn">⚠️ ${tr("مهم: لو مسحت «بيانات الموقع» أو «سجل المتصفح» أو «الكوكيز» من إعدادات المتصفح، بيانات التطبيق كلها هتتمسح. خد نسخة احتياطية الأول، وبعدين تقدر ترجعها بزرار «استعادة من ملف».", "Important: if you clear «Site data», «Browsing history» or «Cookies» in your browser settings, all app data will be deleted. Download a backup first, then restore it with «Restore from a file».")}</div>
    <button class="btn primary" data-backup-download>📦 ${tr("تحميل النسخة", "Download backup")}</button>
    <div class="msg" id="downloadMsg"></div>
    <label class="btn file-btn">📥 ${tr("استعادة من ملف", "Restore from a file")}<input type="file" id="restoreFile" accept=".md,.json,text/markdown,application/json" hidden></label>
    <div class="msg" id="restoreMsg"></div>
  </div>`;
  const saved = savedAll(), data = logAll(), snaps = get("wl-snap-v1", {}), notesAll = get("wl-notes-v1", {});
  const prs = get("wl-pr-v1", []);
  const prDates = new Set(prs.map(p => p.date));
  const allDates = Object.keys(saved).filter(d => Object.values(saved[d] || {}).some(Boolean)).sort().reverse();
  const dates = historyFilter === "pr" ? allDates.filter(d => prDates.has(d)) : allDates;

  html += `<div class="filter-row">
    <button class="btn small ${historyFilter === "all" ? "primary" : ""}" data-hfilter="all">${tr("كل الجلسات", "All sessions")}</button>
    <button class="btn small ${historyFilter === "pr" ? "primary" : ""}" data-hfilter="pr">🏆 ${tr("الأرقام القياسية", "Personal records")}</button>
  </div>`;
  if (!dates.length) html += `<div class="sub">${historyFilter === "pr" ? tr(`${youPre("، ")}مفيش أرقام قياسية لسه.`, `${youPre("")}no personal records yet.`) : tr(`${youPre("، ")}مفيش تسجيلات محفوظة لسه.`, `${youPre("")}no logs saved yet.`)}</div>`;

  let lastMonth = "";
  dates.forEach(date => {
    const month = new Date(date + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { month: "long", year: "numeric" });
    if (month !== lastMonth) { html += `<h2 class="month-title">${month}</h2>`; lastMonth = month; }
    const sessPrs = prs.filter(p => p.date === date);
    Object.keys(saved[date]).filter(id => saved[date][id]).forEach(dayId => {
      const found = findDay(dayId);
      const snap = (snaps[date] || {})[dayId];
      const entries = data[date]?.[dayId] || {};
      const exMap = snap ? Object.fromEntries(snap.exercises.map(e => [e.id, e])) : found ? Object.fromEntries(found.day.exercises.map(e => [e.id, e])) : {};
      const groups = {};
      Object.entries(entries).forEach(([k, e]) => {
        if (e.skip) return;
        if (!e.done && e.reps === "") return;
        (groups[keyEx(k)] ||= []).push({ si: keySi(k), e });
      });
      const setCount = Object.values(groups).reduce((n, g) => n + g.length, 0);
      const dayTitle = snap ? `${esc(L(snap.progName))} · ${esc(L(snap.dayName))}` : found ? `${esc(L(found.prog.name))} · ${esc(L(found.day.name))}` : tr("يوم محذوف", "Deleted day");
      const savedOrder = get("wl-order-v1", {})[date]?.[dayId] || [];
      const exHtml = Object.entries(groups).sort((x, y) => {
        const ix = savedOrder.indexOf(x[0]), iy = savedOrder.indexOf(y[0]);
        return (ix < 0 ? 1e6 : ix) - (iy < 0 ? 1e6 : iy);
      }).map(([exId, sets], idx) => {
        const ex = exMap[exId];
        const snapEx = (((snaps[date] || {})[dayId] || {}).exercises || []).find(x => x.id === exId);
        const shown = snapEx || ex;
        const exNote = exNotesAll()[date] && exNotesAll()[date][dayId] && exNotesAll()[date][dayId][exId];
        return `<div class="h-line"><span class="ex-name">${idx + 1}. ${shown ? esc(L(shown.name)) : tr("تمرين محذوف", "Deleted exercise")}</span>
          <div class="h-detail">${sets.sort((a, b) => a.si - b.si).map(s2 => `${s2.si + 1}: ${fmtSet(ex, s2.e)}`).join(" | ")}</div>${exNote ? `<div class="sub">📝 ${esc(String(exNote))}</div>` : ""}</div>`;
      }).join("");
      const durRec = (get("workout-durations-v1", {})[date] || {})[dayId];
      const dur = durRec && typeof durRec.total === "number" ? durRec.total : null;
      const sessNote = notesAll[date] && notesAll[date][dayId];
      const focus = get("wl-hist-focus", null);
      const focusOn = !!focus && focus.date === date && focus.dayId === dayId;
      html += `<details class="session" data-sess="${esc(date)}|${esc(dayId)}" ${focusOn || openNow.has(`${date}|${dayId}`) ? "open" : ""} ${focusOn ? "data-focus" : ""}>
        <summary>
          <span class="s-title">${dayTitle}</span>
          <span class="s-meta">${setCount} ${tr("مجموعة", "sets")}${dur ? ` · ⏱ ${dur} ${tr("د", "min")}` : ""}${sessPrs.length ? ` · 🏆 ${sessPrs.length}` : ""}</span>
          <span class="s-date">${fmtDayDate(date)}</span>
        </summary>
        <div class="s-body">
          ${sessNote ? `<div class="sub">📝 ${esc(String(sessNote))}</div>` : ""}
          ${sessPrs.map(p => `<div class="pr-row">🏆 ${esc(p.name)} · ${p.weight} kg</div>`).join("")}
          <div class="dur-row"><span class="sub">⏱ ${tr("مدة التمرين", "Workout time")}: <b>${dur ?? tr("غير مسجلة", "not recorded")}</b>${dur ? ` ${tr("دقيقة", "min")}` : ""}</span><button class="btn small" data-dur-edit="${esc(date)}|${esc(dayId)}">✏️ ${tr("تعديل", "Edit")}</button></div>
          ${exHtml}
          <div class="actions"><button class="btn small" data-edit-day="${esc(date)}|${esc(dayId)}">${armed(`edit|${date}|${dayId}`) ? tr("اضغط تاني للتأكيد", "Tap again to confirm") : tr("✏️ تعديل", "✏️ Edit")}</button><button class="btn small danger" data-del-date="${esc(date)}" data-del-day="${esc(dayId)}">${armed(`deldate|${date}|${dayId}`) ? tr("اضغط تاني للتأكيد", "Tap again to confirm") : tr("🗑️ حذف اليوم", "🗑️ Delete day")}</button></div>
        </div>
      </details>`;
    });
  });
  $("content").innerHTML = html;
}


// ============ Session summary, personal records and celebration ============
// Personal records: a weight heavier than anything logged for that exercise on an earlier date.
function sessionSummary(date, dayId, day) {
  const all = logAll();
  const entries = (all[date] || {})[dayId] || {};
  let sets = 0, volume = 0;
  const bestNow = {};
  day.exercises.forEach(ex => ex.weights.forEach((_, si) => {
    const e = entries[`${ex.id}-${si}`];
    if (!e || e.skip || !e.done) return;
    sets++;
    const w = kgOf(e);
    const r = ex.unit === "sec" ? 0 : (Number(e.reps) || 0);
    volume += w * r;
    if (!bestNow[ex.id] || w > bestNow[ex.id].w) bestNow[ex.id] = { w, name: L(ex.name) };
  }));
  const prs = [];
  Object.entries(bestNow).forEach(([exId, best]) => {
    if (best.w <= 0) return;
    let prev = null;
    Object.keys(all).forEach(d => {
      if (d === date) return;
      Object.values(all[d] || {}).forEach(dayEntries => Object.entries(dayEntries).forEach(([k, e]) => {
        if (keyEx(k) !== exId || !e.done || e.skip) return;
        const w = kgOf(e);
        if (w > 0 && (prev === null || w > prev)) prev = w;
      }));
    });
    if (prev !== null && best.w > prev) prs.push({ name: best.name, weight: best.w });
  });
  if (prs.length) {
    const rec = get("wl-pr-v1", []);
    prs.forEach(p => rec.push({ date, ...p }));
    put("wl-pr-v1", rec.slice(-300));
  }
  return { sets, volume: Math.round(volume), prs };
}
function showCelebration(s) {
  const box = document.createElement("div");
  box.className = "celebrate";
  const bits = Array.from({ length: 45 }, () =>
    `<span style="left:${(Math.random() * 100).toFixed(1)}%;background:hsl(${Math.floor(Math.random() * 360)},90%,60%);animation-delay:${(Math.random() * 0.7).toFixed(2)}s"></span>`).join("");
  const prHtml = s.prs.map(p => `<div class="pr-row">🏆 ${tr("رقم قياسي جديد", "New personal record")}: <b>${esc(p.name)}</b> · ${p.weight} kg</div>`).join("");
  const achHtml = (s.newAch || []).map(t => `<div class="pr-row">🏅 ${tr(`${youPre("، ")}إنجاز جديد`, `${youPre("")}new achievement`)}: <b>${esc(t)}</b></div>`).join("");
  const hintHtml = s.hint ? `<div class="sub">${esc(s.hint)}</div>` : "";
  const durHtml = s.dur
    ? `<div class="sub">⏱ ${tr("مدة التمرين", "Workout time")}: ${s.dur} ${tr("دقيقة", "min")}</div>`
    : (s.durMissing ? `<div class="sub">⏱ ${tr("المدة مش اتسجلت. ممكن تدخلها يدوي من السجل", "Time was not recorded. You can enter it manually in History")}</div>` : "");
  box.innerHTML = `<div class="confetti">${bits}</div>
    <div class="celebrate-card">
      <div class="cel-emoji">🎉</div>
      <h2>${tr(`أحسنت${profileOf().name ? " يا " + profileOf().name : ""}! خلصت التمرين`, `Well done${profileOf().name ? ", " + profileOf().name : ""}! Workout complete`)}</h2>
      <div class="sub" style="margin-bottom:8px;">${tr(GOAL_COPY[goalKey()].close[0], GOAL_COPY[goalKey()].close[1])}</div>
      <div class="cel-stats">
        <div><b>${s.sets}</b><span>${tr("مجموعة", "sets")}</span></div>
        <div><b>${s.volume}</b><span>${tr("كجم إجمالي", "kg total")}</span></div>
      </div>
      ${achHtml}${prHtml}${durHtml}${hintHtml}
      <button class="btn primary" id="celOk">${tr("تمام", "Nice")}</button>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector("#celOk").addEventListener("click", close);
  // Stays open until the user presses the button (no auto-close, no close on outside tap).
}

// ============ Dashboard (home screen) ============
const MOTIVATION = [
  ["كل تمرين بتعمله بيقربك من نسختك الأقوى 💪", "Every session brings you closer to your strongest self 💪"],
  ["الاستمرارية أهم من الكمال", "Consistency beats perfection"],
  ["جسمك بيتعوّد على اللي بتكرره", "Your body adapts to what you repeat"],
  ["ركز على التقدم مش على الكمال", "Focus on progress, not perfection"],
  ["يوم صعب أحسن من يوم ما اتمرنتش", "A hard session beats a missed one"],
  ["خطوة صغيرة كل يوم بتعمل فرق كبير", "Small steps every day make a big difference"],
  ["النهارده فرصة تكون أحسن من إمبارح", "Today is a chance to be better than yesterday"]
];
// Copy that matches the goal chosen in the profile (used on Home, after a workout and in the timer).
const GOAL_COPY = {
  muscle: { home: [["كل تمرين بيكبّر عضلتك خطوة", "Every session builds your muscle a step further"], ["العضلة بتتبني بالتكرار والوزن، وإنت بتعمل الاتنين", "Muscle grows from repetition and load, and you are doing both"]], close: ["العضلة بتتبني في الجيم، وإنت بتبنيها دلوقتي", "Muscle is built in the gym, and you are building it right now"] },
  fat:    { home: [["كل جلسة بتقربك من وزنك المستهدف", "Every session brings you closer to your target weight"], ["الاستمرار هو اللي بيحرق الدهون على المدى الطويل", "Consistency is what burns fat over the long run"]], close: ["كل جلسة بتقربك من هدفك، كمّل", "Every session brings you closer to your goal, keep going"] },
  fit:    { home: [["اللياقة بتيجي من الانتظام", "Fitness comes from consistency"], ["كل يوم بتتمرن فيه بتبني جسم أقوى", "Every day you train builds a stronger body"]], close: ["خطوة كبيرة النهارده، كمّل", "A big step today, keep it up"] }
};
const goalKey = () => profileOf().goal || "muscle";
// Short personal prefix: "يا أحمد، " / "Ahmed, " (empty when no name is set).
const youPre = (sep = "، ") => { const n = profileOf().name; return n ? tr(`يا ${n}${sep}`, `${n}, `) : ""; };
function motivationLine() {
  const day = Math.floor(Date.now() / 86400000);
  const n = profileOf().name;
  // Half of the days show a goal line; the name is used when it is known.
  const pool = day % 2 === 0 ? GOAL_COPY[goalKey()].home : MOTIVATION;
  const q = pool[day % pool.length];
  const line = tr(q[0], q[1]);
  return n ? tr(`${n}، ${line}`, `${n}, ${line}`) : line;
}
// Personal details the user gives once (name, age, how to be called, goal). Stored on the phone, editable in Settings.
const PROFILE_KEY = "wl-profile-v1";
const profileOf = () => get(PROFILE_KEY, {});
const CALL_WORDS = { champ: ["بطل", "champ"], captain: ["كابتن", "captain"], legend: ["أسطورة", "legend"] };
// Motivational lines that match the goal chosen in the profile.
function goalWords() {
  const goal = profileOf().goal || "muscle";
  const map = {
    muscle: { up: ["زودت الوزن! زي ما العضلة محتاجة", "you increased the weight, that is how muscle grows"], next: ["والمجموعة الجاية ركّز على الأداء عشان العضلة تكبر", "for the next set focus on form so the muscle grows"] },
    fat: { up: ["قوتك بتزيد، وده بيساعدك تحرق أكتر", "your strength is rising, which helps you burn more"], next: ["والمجموعة الجاية استمر بنفس الإيقاع", "keep the same rhythm for the next set"] },
    fit: { up: ["إنت بتتقدم خطوة بخطوة", "you are progressing step by step"], next: ["والمجموعة الجاية ركّز على الأداء والإحساس بالعضلة", "for the next set focus on form and feeling the muscle"] }
  };
  const m = map[goal] || map.muscle;
  return { up: { ar: m.up[0], en: m.up[1] }, next: { ar: m.next[0], en: m.next[1] } };
}
// The word used in motivational lines: the chosen name or form of address.
function callWord() {
  const p = profileOf();
  if (p.call === "name" && p.name) return { ar: p.name, en: p.name };
  if (CALL_WORDS[p.call]) return { ar: CALL_WORDS[p.call][0], en: CALL_WORDS[p.call][1] };
  return { ar: "فحل", en: "champ" };
}
function greetingLine() {
  const h = new Date().getHours(), n = profileOf().name;
  if (h < 12) return tr(`صباح الخير${n ? " يا " + n : ""} ☀️`, `Good morning${n ? ", " + n : ""} ☀️`);
  if (h < 17) return tr(`أهلاً بيك${n ? " يا " + n : ""} 🌤️`, `Good afternoon${n ? ", " + n : ""} 🌤️`);
  return tr(`مساء الخير${n ? " يا " + n : ""} 🌙`, `Good evening${n ? ", " + n : ""} 🌙`);
}
// Weeks in a row with at least one training day (the current week counts, or the streak continues from last week).
function weekStreak(savedDates, today) {
  const weeks = new Set(savedDates.map(d => Math.floor(dayDiff(d, today) / 7)));
  let w = weeks.has(0) ? 0 : 1, n = 0;
  while (weeks.has(w)) { n++; w++; }
  return n;
}
// Longest run of consecutive weeks (ever) with at least one training day.
function bestStreak(savedDates, today) {
  const weeks = [...new Set(savedDates.map(d => Math.floor(dayDiff(d, today) / 7)))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  weeks.forEach(w => { run = prev !== null && w === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = w; });
  return best;
}
// Every achievement with its current progress (cur / goal). ok = earned right now.
function achievementsFor(savedDates, data, saved) {
  let sessions = 0, sets = 0;
  savedDates.forEach(d => Object.keys(saved[d] || {}).forEach(dayId => {
    if (!saved[d][dayId]) return;
    sessions++;
    Object.values((data[d] || {})[dayId] || {}).forEach(e => { if (e.done && !e.skip) sets++; });
  }));
  const prs = get("wl-pr-v1", []).length;
  const best = bestStreak(savedDates, todayKey());
  const item = (id, cur, goal, ico, t) => ({ id, ico, t, cur: Math.min(cur, goal), goal, ok: cur >= goal });
  return [
    item("first", sessions, 1, "🎯", tr("أول تمرين", "First workout")),
    item("t10", sessions, 10, "🔟", tr("10 تمارين", "10 workouts")),
    item("t25", sessions, 25, "🥇", tr("25 تمرين", "25 workouts")),
    item("s100", sets, 100, "💪", tr("100 مجموعة", "100 sets")),
    item("s500", sets, 500, "🏋️", tr("500 مجموعة", "500 sets")),
    item("pr", prs, 1, "🏆", tr("أول رقم قياسي", "First PR")),
    item("streak4", best, 4, "🔥", tr("4 أسابيع متتالية", "4-week streak"))
  ];
}
function savedDatesNow(saved) {
  return Object.keys(saved).filter(d => Object.values(saved[d] || {}).some(Boolean)).sort().reverse();
}
function achievementsNow() {
  const saved = savedAll();
  return achievementsFor(savedDatesNow(saved), logAll(), saved);
}
// Saves every achievement earned right now and not recorded yet, with its date.
// Returns the titles of the ones recorded just now.
function recordAchievements(date) {
  const stored = get("wl-ach-v1", {});
  const fresh = [];
  achievementsNow().forEach(a => { if (a.ok && !stored[a.id]) { stored[a.id] = date; fresh.push(a.t); } });
  if (fresh.length) put("wl-ach-v1", stored);
  return fresh;
}
// The locked achievement closest to being reached, as one line for the celebration.
function nextAchievementHint() {
  const stored = get("wl-ach-v1", {});
  const todo = achievementsNow().filter(a => !stored[a.id] && !a.ok);
  if (!todo.length) return null;
  const a = todo.sort((x, y) => y.cur / y.goal - x.cur / x.goal)[0];
  return tr(`أقرب إنجاز ليك: ${a.t} (${a.cur} / ${a.goal})`, `Closest achievement: ${a.t} (${a.cur} / ${a.goal})`);
}
function ringSvg(pct, big, label, hint = "") {
  const r = 44, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, pct)) / 100);
  return `<div class="ring-col"><div class="ring"><svg viewBox="0 0 110 110" width="110" height="110">
      <circle cx="55" cy="55" r="${r}" class="ring-bg"/>
      <circle cx="55" cy="55" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    </svg><div class="ring-txt"><b>${big}</b><span>${label}</span></div></div>${hint ? `<div class="hint">${hint}</div>` : ""}</div>`;
}
// Share card: a PNG summary of the last 7 days (no data is sent anywhere).
// ============ Cycle report (smart summary of the current cycle) ============
function cycleReport(prog) {
  const { active, lastDone } = cycleInfo(prog);
  const cyc = active || lastDone;
  if (!cyc) return null;
  const dates = Object.values(cyc.byDay).sort();
  const start = dates[0], end = dates[dates.length - 1];
  const data = logAll();
  let done = 0, planned = 0;
  prog.days.forEach(day => {
    planned += day.exercises.reduce((n, e) => n + e.weights.length, 0);
    const dd = cyc.byDay[day.id];
    if (dd) Object.values((data[dd] || {})[day.id] || {}).forEach(e => { if (e.done && !e.skip) done++; });
  });
  const prs = get("wl-pr-v1", []).filter(p => p.date >= start && p.date <= end);
  // Attendance: every planned day, trained or missed, with its sets.
  const days = prog.days.map(day => {
    const dd = cyc.byDay[day.id];
    const entries = dd ? Object.values((data[dd] || {})[day.id] || {}) : [];
    return { name: L(day.name), date: dd || null,
      setsDone: entries.filter(e => e && e.done && !e.skip).length,
      setsPlanned: day.exercises.reduce((n, e) => n + e.weights.length, 0) };
  });
  // Best lift per exercise in this cycle, shown in the unit it was entered in.
  const best = {};
  prog.days.forEach(day => {
    const dd = cyc.byDay[day.id];
    if (!dd) return;
    Object.entries((data[dd] || {})[day.id] || {}).forEach(([key, e]) => {
      if (!e || !e.done || e.skip) return;
      const ex = day.exercises.find(x => x.id === keyEx(key));
      if (!ex || ex.unit === "sec") return;
      const name = L(ex.name), kg = kgOf(e);
      if (!best[name] || kg > best[name].kg) best[name] = { kg, label: `${e.weight} ${unitOf(e)}` };
    });
  });
  const lifts = Object.entries(best).map(([name, v]) => ({ name, label: v.label }));
  const ms = loadMeasures(); // newest first
  const startM = ms.find(m => m.date <= start) || ms.slice().reverse().find(m => m.date > start) || null;
  const endM = ms.find(m => m.date <= end) || null;
  const dw = startM && endM && startM !== endM ? endM.weight - startM.weight : null;
  return {
    active: !!active, start, end, done, planned,
    pct: planned ? Math.round((done / planned) * 100) : 0,
    daysDone: prog.days.filter(d => cyc.byDay[d.id]).length, totalDays: prog.days.length,
    prs, dw, latest: ms[0] || null, days, lifts
  };
}
function reportLines(r) {
  const lines = [];
  lines.push(r.active
    ? tr(`التزام: خلصت ${r.daysDone} من ${r.totalDays} أيام (${r.pct}% من المجموعات)`, `Consistency: ${r.daysDone} of ${r.totalDays} days (${r.pct}% of sets)`)
    : tr("الدورة الأخيرة خلصت. ابدأ دورة جديدة عشان التقرير يبدأ من جديد.", "Last cycle is complete. Start a new cycle to begin a new report."));
  if (r.prs.length) {
    const best = r.prs[r.prs.length - 1];
    lines.push(tr(`قوة: ${r.prs.length} رقم قياسي جديد، آخرهم ${best.name} (${best.weight} kg)`, `Strength: ${r.prs.length} new PR${r.prs.length > 1 ? "s" : ""}, latest ${best.name} (${best.weight} kg)`));
  } else {
    lines.push(tr("قوة: مفيش أرقام قياسية في الدورة دي لسه. زوّد الوزن تدريجياً.", "Strength: no new PRs this cycle yet. Add weight gradually."));
  }
  if (r.dw !== null) {
    const word = r.dw < 0 ? tr("نزل", "dropped") : r.dw > 0 ? tr("زاد", "gained") : tr("ثبت", "stayed");
    lines.push(tr(`جسم: وزنك ${word} ${Math.abs(r.dw).toFixed(1)} kg خلال الدورة`, `Body: weight ${word} ${Math.abs(r.dw).toFixed(1)} kg this cycle`));
  } else {
    lines.push(tr("جسم: سجّل قياسين على الأقل في الدورة عشان تشوف التغير", "Body: log two measurements in the cycle to see the change"));
  }
  if (r.active && r.pct < 100) lines.push(tr("الخطوة الجاية: كمّل الأيام الباقية عشان تقفل الدورة", "Next step: finish the remaining days to close the cycle"));
  return lines;
}
function reportCardHtml(prog) {
  const r = cycleReport(prog);
  if (!r) return `<div class="card report-card"><h2>📊 ${tr("تقرير الدورة", "Cycle report")}</h2><div class="sub">${tr("ابدأ أول يوم في البرنامج عشان التقرير يظهر.", "Train the first day of the program to see the report.")}</div></div>`;
  const lines = reportLines(r);
  return `<div class="card report-card">
    <h2>📊 ${tr("تقرير الدورة", "Cycle report")}</h2>
    <div class="sub">${r.start} → ${r.end}</div>
    <div class="report-stats">
      <div><b>${r.daysDone}/${r.totalDays}</b><span>${tr("أيام", "days")}</span></div>
      <div><b>${r.done}/${r.planned}</b><span>${tr("مجموعة", "sets")}</span></div>
      <div><b>${r.prs.length}</b><span>${tr("أرقام قياسية", "PRs")}</span></div>
      <div><b>${r.dw === null ? "—" : `${r.dw > 0 ? "+" : ""}${r.dw.toFixed(1)}`}</b><span>${tr("kg وزن", "kg weight")}</span></div>
    </div>
    ${lines.map(l => `<div class="rline">• ${esc(l)}</div>`).join("")}
    <div class="sub report-meta">${r.latest ? `${tr("الطول", "Height")} ${r.latest.height} cm · ${tr("الوزن", "Weight")} ${r.latest.weight} kg · BMI ${r.latest.bmi}` : tr("سجّل قياسك عشان يظهر الطول والوزن هنا", "Log a measurement to show height and weight here")}</div>
  </div>`;
}

function shareCycleImage() {
  const prog = activeProg();
  const r = prog ? cycleReport(prog) : null;
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 2160;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 1080, 2160);
  g.addColorStop(0, "#0a0a0a"); g.addColorStop(1, "#7f1d1d");
  x.fillStyle = g; x.fillRect(0, 0, 1080, 2160);
  x.textAlign = "center"; x.fillStyle = "#ffffff";
  x.font = "bold 100px sans-serif"; x.fillText("GEDO FIT", 540, 200);
  x.font = "44px sans-serif"; x.fillStyle = "#fca5a5";
  const who = profileOf().name;
  x.fillText(r ? `${r.start} → ${r.end}` : tr("تقرير الدورة", "Cycle report"), 540, 280);
  if (who) { x.font = "bold 48px sans-serif"; x.fillStyle = "#ffffff"; x.fillText(tr(`تقرير ${who}`, `${who}'s report`), 540, 350); }
  if (r) {
    const boxes = [
      [`${r.daysDone}/${r.totalDays}`, tr("أيام", "days")],
      [`${r.done}/${r.planned}`, tr("مجموعة", "sets")],
      [String(r.prs.length), tr("أرقام قياسية", "PRs")],
      [r.dw === null ? "—" : `${r.dw > 0 ? "+" : ""}${r.dw.toFixed(1)}`, tr("kg وزن", "kg weight")]
    ];
    boxes.forEach(([big, label], i) => {
      const cx = 60 + (i % 2) * 500, cy = 340 + Math.floor(i / 2) * 260;
      x.fillStyle = "rgba(255,255,255,0.08)";
      if (x.roundRect) { x.beginPath(); x.roundRect(cx, cy, 460, 220, 32); x.fill(); } else x.fillRect(cx, cy, 460, 220);
      x.fillStyle = "#ffffff"; x.font = "bold 96px sans-serif"; x.fillText(big, cx + 230, cy + 130);
      x.fillStyle = "#fca5a5"; x.font = "38px sans-serif"; x.fillText(label, cx + 230, cy + 190);
    });
    x.textAlign = "left"; x.fillStyle = "#ffffff"; x.font = "38px sans-serif";
    reportLines(r).slice(0, 4).forEach((line, i) => {
      let t = `• ${line}`;
      while (x.measureText(t).width > 960 && t.length > 10) t = t.slice(0, -2);
      x.fillText(t, 60, 880 + i * 70);
    });
    x.textAlign = "center";
    // Attendance: which planned days were trained and how many sets.
    x.textAlign = "left"; x.fillStyle = "#fca5a5"; x.font = "bold 40px sans-serif";
    x.fillText(tr("الأيام", "Days"), 60, 1230);
    r.days.slice(0, 8).forEach((d, i) => {
      const done = !!d.date;
      x.fillStyle = done ? "#86efac" : "#fca5a5"; x.font = "36px sans-serif";
      const when = done ? d.date.slice(5) : (r.active ? tr("لسه", "pending") : tr("غبت", "missed"));
      x.fillText(`${done ? "✓" : "✗"}  ${d.name}`, 60, 1290 + i * 56);
      x.textAlign = "right"; x.fillStyle = "#ffffff";
      x.fillText(`${when} · ${d.setsDone}/${d.setsPlanned}`, 1020, 1290 + i * 56);
      x.textAlign = "left";
    });
    // Top lifts of the cycle (in the unit each was entered in).
    const liftTop = 1290 + Math.min(r.days.length, 8) * 56 + 60;
    x.fillStyle = "#fca5a5"; x.font = "bold 40px sans-serif";
    x.fillText(tr("أوزانك في الدورة", "Your lifts this cycle"), 60, liftTop);
    r.lifts.slice(0, 6).forEach((l, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const lx = 60 + col * 500, ly = liftTop + 60 + row * 56;
      let t = `${l.name}: ${l.label}`;
      x.fillStyle = "#ffffff"; x.font = "32px sans-serif";
      while (x.measureText(t).width > 460 && t.length > 8) t = t.slice(0, -2);
      x.fillText(t, lx, ly);
    });
  }
  x.fillStyle = "#9ca3af"; x.font = "34px sans-serif";
  x.fillText(todayKey(), 540, 2110);
  c.toBlob(blob => {
    if (!blob) return;
    const file = new File([blob], `gedo-fit-cycle-${todayKey()}.png`, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: "GEDO FIT" }).catch(() => {});
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  }, "image/png");
}


// Build exercise history from saved-session snapshots, so renamed/removed program
// exercises can still be analyzed without depending on the current program blueprint.
// Finds a day's exercises by its id across all programs (day ids are unique per program).
function dayExercisesById(dayId) {
  const lib = get("wl-library-v1", {});
  for (const p of (lib.programs || [])) {
    const day = (p.days || []).find(x => x.id === dayId);
    if (day) return day.exercises || [];
  }
  return [];
}
function exerciseProgressData() {
  const data = logAll(), saved = savedAll(), snaps = get("wl-snap-v1", {});
  const byName = new Map();
  Object.keys(saved).sort().forEach(date => {
    Object.entries(saved[date] || {}).forEach(([dayId, isSaved]) => {
      if (!isSaved) return;
      const session = data[date]?.[dayId] || {};
      // Older sessions have no snapshot: look the day up by its id in every saved program.
      const exercises = snaps[date]?.[dayId]?.exercises || dayExercisesById(dayId);
      exercises.forEach(ex => {
        if (ex.unit === "sec") return;
        const name = enOf(ex.name);
        if (!name) return;
        const sets = Object.entries(session).filter(([key, entry]) =>
          keyEx(key) === ex.id && entry && entry.done && !entry.skip &&
          Number(entry.reps) > 0 && Number(entry.weight) > 0
        );
        if (!sets.length) return;
        const weights = sets.map(([, entry]) => kgOf(entry)).filter(v => Number.isFinite(v) && v > 0);
        if (!weights.length) return;
        const maxKg = Math.max(...weights);
        const volume = sets.reduce((sum, [, entry]) => sum + kgOf(entry) * Number(entry.reps || 0), 0);
        if (!byName.has(name)) byName.set(name, { name: ex.name, sessions: [] });
        byName.get(name).sessions.push({ date, maxKg, volume, setCount: sets.length });
      });
    });
  });
  for (const item of byName.values()) item.sessions.sort((a,b) => a.date.localeCompare(b.date));
  return [...byName.entries()].filter(([,v]) => v.sessions.length > 0)
    .sort((a,b) => L(a[1].name).localeCompare(L(b[1].name)));
}

function exerciseProgressChart(points) {
  if (points.length < 2) return `<div class="analytics-empty">${tr("سجّل التمرين في جلستين مختلفتين على الأقل عشان نقدر نعرض تطور الوزن.", "Log this exercise in at least two different sessions to see its progress.")}</div>`;
  const W=320,H=164,P=30, vals=points.map(p=>p.maxKg);
  const min=Math.max(0,Math.min(...vals)*.92), max=Math.max(...vals)*1.04, span=max-min||1;
  const x=i=>P+i*(W-2*P)/(points.length-1), y=v=>H-P-((v-min)/span)*(H-2*P);
  const line=points.map((p,i)=>`${x(i).toFixed(1)},${y(p.maxKg).toFixed(1)}`).join(" ");
  const dots=points.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.maxKg)}" r="4" fill="var(--accent)"><title>${p.date}: ${p.maxKg.toFixed(1)} kg</title></circle>
    <text x="${x(i)}" y="${y(p.maxKg)-9}" text-anchor="middle" font-size="10" class="wc-val">${p.maxKg.toFixed(1)}</text>
    <text x="${x(i)}" y="${H-7}" text-anchor="middle" font-size="9" class="wc-date">${p.date.slice(5)}</text>`).join("");
  return `<svg class="analytics-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${tr("تطور أعلى وزن في التمرين","Exercise top weight progress")}">
    <line x1="${P}" y1="${H-P}" x2="${W-P}" y2="${H-P}" stroke="var(--border)"/>
    <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg>`;
}

// ===== Phase 3: calendar, weekly insights, fitness journey =====
const sessionDatesAll = () => {
  const saved = savedAll();
  return Object.keys(saved).filter(d => Object.values(saved[d] || {}).some(Boolean)).sort();
};
const exMapOf = dayId => { const m = {}; dayExercisesById(dayId).forEach(e => { m[e.id] = e; }); return m; };
const shiftMonth = (key, delta) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
// Sessions, sets and kg volume for saved sessions from `fromAgo` to `toAgo` days ago (inclusive).
function windowStats(fromAgo, toAgo) {
  const today = todayKey(), data = logAll(), saved = savedAll();
  let sessions = 0, sets = 0, volume = 0;
  Object.keys(saved).forEach(date => {
    const ago = dayDiff(date, today);
    if (ago < fromAgo || ago > toAgo) return;
    Object.entries(saved[date] || {}).forEach(([dayId, ok]) => {
      if (!ok) return;
      sessions++;
      const units = exMapOf(dayId);
      Object.entries((data[date] || {})[dayId] || {}).forEach(([key, e]) => {
        if (!e || !e.done || e.skip) return;
        sets++;
        const ex = units[keyEx(key)];
        if (ex && ex.unit === "sec") return;
        volume += kgOf(e) * (Number(e.reps) || 0);
      });
    });
  });
  return { sessions, sets, volume: Math.round(volume) };
}
function consistencyPct() {
  const prog = activeProg();
  if (!prog || !prog.days.length) return null;
  const last4 = windowStats(0, 27).sessions;
  return Math.min(100, Math.round((last4 / (prog.days.length * 4)) * 100));
}
function calendarCard() {
  const today = todayKey(), thisMonth = today.slice(0, 7);
  let key = get("wl-cal-month", "");
  if (!/^\d{4}-\d{2}$/.test(key) || key > thisMonth) key = thisMonth;
  const [y, m] = key.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const done = new Set(sessionDatesAll());
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span class="cal-cell cal-empty"></span>');
  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${key}-${String(day).padStart(2, "0")}`;
    const cls = ["cal-cell", done.has(date) ? "cal-done" : "", date === today ? "cal-today" : ""].join(" ");
    cells.push(done.has(date)
      ? `<button type="button" class="${cls}" data-cal-date="${date}">${day}</button>`
      : `<span class="${cls}">${day}</span>`);
  }
  const monthLabel = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(tr("ar-EG", "en-GB"), { month: "long", year: "numeric", timeZone: "UTC" });
  const trained = [...done].filter(d => d.startsWith(key)).length;
  const names = tr("ح ن ث ر خ ج س", "Su Mo Tu We Th Fr Sa").split(" ");
  return `<div class="card phase3-card">
    <div class="analytics-head"><h2>${tr("التقويم", "Calendar")}</h2><span class="dash-chip">${trained} ${tr("أيام تدريب", "training days")}</span></div>
    <div class="cal-nav">
      <button type="button" class="btn small" data-cal-nav="-1">›</button>
      <b>${monthLabel}</b>
      <button type="button" class="btn small" data-cal-nav="1" ${key >= thisMonth ? "disabled" : ""}>‹</button>
    </div>
    <div class="cal-grid">${names.map(n => `<span class="cal-head">${n}</span>`).join("")}${cells.join("")}</div>
    <div class="sub">${tr("اضغط على يوم عليه علامة عشان تشوف الجلسة في السجل.", "Tap a highlighted day to open that session in History.")}</div>
  </div>`;
}
function weeklyCard() {
  const cur = windowStats(0, 6), prev = windowStats(7, 13);
  const arrow = n => (n > 0 ? "▲" : n < 0 ? "▼" : "•");
  const pct = consistencyPct();
  return `<div class="card phase3-card">
    <div class="analytics-head"><h2>${tr("أسبوعك", "Your week")}</h2><span class="dash-chip">${tr("آخر 7 أيام", "Last 7 days")}</span></div>
    <div class="analytics-stats">
      <div class="analytics-stat"><b>${cur.sessions} ${arrow(cur.sessions - prev.sessions)}</b><small>${tr("جلسات", "sessions")}</small></div>
      <div class="analytics-stat"><b>${cur.sets} ${arrow(cur.sets - prev.sets)}</b><small>${tr("مجموعات", "sets")}</small></div>
      <div class="analytics-stat"><b>${cur.volume} ${arrow(cur.volume - prev.volume)}</b><small>${tr("كجم حجم تدريب", "kg volume")}</small></div>
    </div>
    <div class="sub">${tr("الأسبوع اللي فات:", "Previous week:")} ${prev.sessions} ${tr("جلسات", "sessions")} · ${prev.sets} ${tr("مجموعات", "sets")} · ${prev.volume} kg</div>
    ${pct === null ? "" : `<div class="sub">${tr("نسبة الالتزام (آخر 4 أسابيع):", "Consistency (last 4 weeks):")} <b>${pct}%</b></div>`}
  </div>`;
}
function journeyCard() {
  const dates = sessionDatesAll(), saved = savedAll(), data = logAll();
  let sessions = 0;
  const muscles = {};
  dates.forEach(date => Object.entries(saved[date] || {}).forEach(([dayId, ok]) => {
    if (!ok) return;
    sessions++;
    const units = exMapOf(dayId);
    const seen = new Set();
    Object.entries((data[date] || {})[dayId] || {}).forEach(([key, e]) => {
      if (!e || !e.done || e.skip) return;
      const ex = units[keyEx(key)];
      if (!ex || !ex.muscle) return;
      const name = (typeof ex.muscle === "string" ? ex.muscle : L(ex.muscle)).split(" - ")[0].trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      muscles[name] = (muscles[name] || 0) + 1;
    });
  }));
  const topMuscle = Object.entries(muscles).sort((a, b) => b[1] - a[1])[0];
  let improved = null;
  exerciseProgressData().forEach(([, v]) => {
    if (v.sessions.length < 2) return;
    const delta = v.sessions[v.sessions.length - 1].maxKg - v.sessions[0].maxKg;
    if (!improved || delta > improved.delta) improved = { name: L(v.name), delta };
  });
  const perMonth = {};
  dates.forEach(d => { perMonth[d.slice(0, 7)] = (perMonth[d.slice(0, 7)] || 0) + 1; });
  const bestMonth = Object.entries(perMonth).sort((a, b) => b[1] - a[1])[0];
  const monthName = k => { const [y, m] = k.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(tr("ar-EG", "en-GB"), { month: "long", year: "numeric", timeZone: "UTC" }); };
  const tile = (value, label) => `<div class="analytics-stat"><b>${value}</b><small>${label}</small></div>`;
  return `<div class="card phase3-card">
    <div class="analytics-head"><h2>${tr("رحلتك في GEDO FIT", "Your Fitness Journey")}</h2></div>
    <div class="analytics-stats">
      ${tile(dates.length, tr("أيام تدريب", "training days"))}
      ${tile(sessions, tr("جلسات مكتملة", "completed sessions"))}
      ${tile(topMuscle ? esc(topMuscle[0]) : "—", tr("أكتر عضلة تدربت", "most trained muscle"))}
      ${tile(improved ? `${improved.delta > 0 ? "+" : ""}${improved.delta.toFixed(1)} kg` : "—", tr(`أكتر تمرين تطور${improved ? ": " + esc(improved.name) : ""}`, `Most improved${improved ? ": " + esc(improved.name) : ""}`))}
    </div>
    ${bestMonth ? `<div class="sub">${tr("أحسن شهر في الانتظام:", "Most consistent month:")} <b>${esc(monthName(bestMonth[0]))}</b> (${bestMonth[1]} ${tr("أيام", "days")})</div>` : ""}
  </div>`;
}
function phase3Cards() { return weeklyCard() + calendarCard() + journeyCard(); }
function exerciseProgressCard() {
  const items = exerciseProgressData();
  if (!items.length) return "";
  const stored = get("wl-analytics-exercise-v1", "");
  const selected = items.find(([name]) => name === stored) || items[items.length - 1];
  const [name, item] = selected, points = item.sessions.slice(-8);
  const first = points[0], last = points[points.length - 1];
  const delta = points.length > 1 ? last.maxKg - first.maxKg : null;
  const deltaText = delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} kg`;
  const options = items.map(([key, value]) => `<option value="${esc(key)}" ${key===name?"selected":""}>${esc(L(value.name))}</option>`).join("");
  return `<div class="card exercise-analytics">
    <div class="analytics-head"><h2>${tr("تطور أداء التمارين","Exercise progress")}</h2><span class="dash-chip">${tr("آخر 8 جلسات","Last 8 sessions")}</span></div>
    <label class="sub" for="dashExerciseSelect">${tr("اختر التمرين","Choose exercise")}</label>
    <select id="dashExerciseSelect" class="analytics-select">${options}</select>
    <div class="analytics-stats">
      <div class="analytics-stat"><b>${last.maxKg.toFixed(1)} kg</b><small>${tr("أعلى وزن في آخر جلسة","Top weight in latest session")}</small></div>
      <div class="analytics-stat"><b>${deltaText}</b><small>${tr("التغير خلال الفترة المعروضة","Change across shown period")}</small></div>
    </div>
    ${exerciseProgressChart(points)}
    <div class="analytics-empty">${tr("الرسم يعرض أعلى وزن مسجّل في كل جلسة محفوظة. المقارنة بالكيلوجرام حتى لو كنت بتسجل بالرطل.", "The chart shows the top weight in each saved session. Values are normalized to kilograms, even if you log in pounds.")}</div>
  </div>`;
}

function renderDashboard() {
  const prog = activeProg();
  const today = todayKey();
  const data = logAll(), saved = savedAll();
  const savedDates = Object.keys(saved).filter(d => Object.values(saved[d] || {}).some(Boolean)).sort().reverse();
  const daysSince = savedDates.length ? dayDiff(savedDates[0], today) : null;
  const weekDates = savedDates.filter(d => { const g = dayDiff(d, today); return g >= 0 && g < 7; });
  let weekSets = 0, weekVolume = 0;
  weekDates.forEach(date => Object.entries(data[date] || {}).forEach(([dayId, entries]) => {
    // Count only sessions the user explicitly saved, not unfinished drafts.
    if (!saved[date]?.[dayId]) return;
    const found = findDay(dayId);
    Object.entries(entries || {}).forEach(([key, entry]) => {
      if (!entry || !entry.done || entry.skip) return;
      weekSets++;
      const exId = keyEx(key);
      const exercise = found?.day.exercises.find(ex => ex.id === exId);
      // Training volume is load × reps for completed resistance sets only.
      if (!exercise || exercise.unit === "sec") return;
      const reps = Number(entry.reps);
      const loadKg = kgOf(entry);
      if (Number.isFinite(reps) && reps > 0 && Number.isFinite(loadKg) && loadKg > 0) weekVolume += loadKg * reps;
    });
  }));
  const ms = loadMeasures();
  const latest = ms[0];
  const streak = weekStreak(savedDates, today);
  const dashStat = (icon, value, label, hint = "") =>
    `<div class="stat"><div class="stat-ico">${icon}</div><div class="stat-val">${value}</div><div class="stat-lbl">${label}</div>${hint ? `<div class="hint">${hint}</div>` : ""}</div>`;
  const dayName = d => new Date(d + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { weekday: "long" });
  const lastHint = savedDates.length
    ? tr(`آخر تمرين كان ${dayName(savedDates[0])} ${savedDates[0]}`, `Last workout: ${dayName(savedDates[0])} ${savedDates[0]}`)
    : tr(`${youPre("، ")}لسه ما سجلتش تمرين`, `${youPre("")}no workout logged yet`);

  let html = `<div class="dash-hello">${greetingLine()}</div>
    <div class="dash-motive">${motivationLine()}</div>`;

  if (!prog) {
    html += `<div class="card dash-hero"><h2>${tr("ابدأ ببرنامج", "Start with a program")}</h2>
      <p>${tr("اختار برنامج جاهز أو اعمل برنامجك الخاص عشان تبدأ التتبع.", "Pick a ready program or build your own to start tracking.")}</p>
      <button class="btn dash-start" data-go="programs">${tr("روح للبرامج", "Go to Programs")}</button></div>`;
  } else {
    const nextDay = nextDayFor(prog);
    const sets = nextDay.exercises.reduce((a, e) => a + e.weights.length, 0);
    const { active, lastDone } = cycleInfo(prog);
    const cyc = active || lastDone;
    const doneDays = cyc ? prog.days.filter(d => cyc.byDay[d.id]).length : 0;
    const pct = prog.days.length ? Math.round((doneDays / prog.days.length) * 100) : 0;
    html += `<div class="card dash-hero">
      <div><span class="dash-chip">${esc(L(prog.name))}</span></div>
      <div class="dash-hero-title">${tr("النهارده", "Next up")}: ${esc(L(nextDay.name))}</div>
      <div class="dash-hero-sub">${tr(`${nextDay.exercises.length} تمرين · ${sets} مجموعة`, `${nextDay.exercises.length} exercises · ${sets} sets`)}</div>
      <button class="btn dash-start" data-start>▶ ${tr("ابدأ التمرين", "Start workout")}</button>
    </div>`;
    html += `<div class="card rings-card">
      ${ringSvg(pct, `${pct}%`, tr("الدورة", "cycle"), tr(`${doneDays} من ${prog.days.length} أيام خلصوا`, `${doneDays} of ${prog.days.length} days done`))}
      ${ringSvg((weekDates.length / 7) * 100, `${weekDates.length}/7`, tr("آخر 7 أيام", "last 7 days"), tr("أيام فيها تمرين", "days with a workout"))}
      <div class="streak-line">🔥 ${streak === 0
        ? tr(`${youPre("، ")}ابدأ سلسلتك هذا الأسبوع 💪`, `${youPre("")}start your streak this week 💪`)
        : tr(`${streak} ${streak === 1 ? "أسبوع متتالي" : "أسابيع متتالية"} بتتمرّن فيهم`, `${streak} ${streak === 1 ? "week" : "weeks"} in a row with training`)}</div>
    </div>`;
    html += `<div class="dash-grid">
      ${dashStat("🔥", daysSince === null ? "—" : daysSince === 0 ? tr("النهارده", "Today") : tr(`${daysSince} يوم`, `${daysSince} days`), tr("من آخر تمرين", "since last workout"), lastHint)}
      ${dashStat("💪", weekSets, tr("مجموعة منجزة", "sets done"), tr("المجموعات المكتملة خلال آخر 7 أيام", "completed sets in the last 7 days"))}
      ${dashStat("⚖️", latest ? `${latest.weight} kg` : "—", latest ? `BMI ${latest.bmi}` : tr("سجّل قياسك الأول", "Log your first measurement"), latest ? tr(`آخر وزن مسجّل بتاريخ ${esc(latest.date)}`, `Latest weight logged on ${esc(latest.date)}`) : "")}
      ${dashStat("📈", weekVolume > 0 ? Math.round(weekVolume).toLocaleString(lang === "ar" ? "ar-EG" : "en-US") : "—", tr("حجم التدريب", "Training volume"), tr("كجم × تكرارات · آخر 7 أيام", "kg × reps · last 7 days"))}
    </div>`;
    html += `<div class="card dash-section"><h2>${tr("دورة البرنامج", "Program cycle")}</h2>
      <div class="dash-days">${prog.days.map(d => `<span class="dash-day ${cyc && cyc.byDay[d.id] ? "done" : ""}">${cyc && cyc.byDay[d.id] ? "✅" : "⬜"} ${esc(L(d.name))}</span>`).join("")}</div>
    </div>`;
  }

  const durMap = get("workout-durations-v1", {});
  const progNow = activeProg();
  let durHtml = "";
  if (progNow) {
    const rows = progNow.days.map(day => {
      const vals = [];
      Object.keys(durMap).forEach(d => {
        const rec = durMap[d] && durMap[d][day.id];
        if (rec && typeof rec.total === "number" && isSaved(d, day.id)) vals.push(rec.total);
      });
      return { name: L(day.name), avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null, n: vals.length };
    }).filter(r => r.avg !== null);
    if (rows.length) durHtml = `<div class="card"><h2>⏱ ${tr("مدة التمرين", "Workout time")}</h2>${rows.map(r => `<div class="sub">${esc(r.name)}: <b>${r.avg} ${tr("دقيقة", "min")}</b> (${r.n} ${tr("مرة", "times")})</div>`).join("")}</div>`;
  }
  html += durHtml;
  const ach = achievementsFor(savedDates, data, saved);
  const storedAch = get("wl-ach-v1", {});
  const bestWeeks = bestStreak(savedDates, todayKey());
  const lastId = Object.keys(storedAch).sort((x, y) => storedAch[y].localeCompare(storedAch[x]))[0];
  const lastA = lastId ? ach.find(a => a.id === lastId) : null;
  html += `<details class="card ach-card"><summary><h2>${tr("الإنجازات", "Achievements")}</h2></summary>
    <div class="badges">${ach.map(a => `<span class="badge-chip ${storedAch[a.id] || a.ok ? "on" : ""}">${a.ico} ${a.t}${storedAch[a.id] || a.ok ? "" : ` <small>${a.cur} / ${a.goal}</small>`}</span>`).join("")}</div>
    <div class="sub">${tr("أطول سلسلة", "Best streak")}: ${bestWeeks} ${tr("أسبوع متتالي", "weeks in a row")}</div>
    ${lastA ? `<div class="sub">${tr("آخر إنجاز", "Latest achievement")}: ${esc(lastA.t)} · ${storedAch[lastId]}</div>` : ""}</details>`;

  const prs = get("wl-pr-v1", []);
  if (prs.length) {
    const last = prs[prs.length - 1];
    html += `<div class="pr-row">🏆 ${tr("آخر رقم قياسي", "Latest PR")}: <b>${esc(last.name)}</b> · ${last.weight} kg · ${last.date}</div>`;
  }

  if (prog) html += reportCardHtml(prog);
  html += exerciseProgressCard() + phase3Cards();
  html += `<div class="card dash-section"><h2>${tr("تطور الوزن", "Weight trend")}</h2>${weightChart(ms)}</div>`;
  if (savedDates.length) {
    const snaps = get("wl-snap-v1", {});
    html += `<div class="card dash-section"><h2>${tr("آخر جلسات", "Recent sessions")}</h2>`;
    savedDates.slice(0, 3).forEach(d => {
      const names = Object.keys(saved[d]).filter(id => saved[d][id]).map(id => {
        const sn = (snaps[d] || {})[id];
        const f = findDay(id);
        return sn ? L(sn.dayName) : f ? L(f.day.name) : tr("يوم", "Day");
      });
      html += `<div class="vol-row"><span>${esc(d)}</span><span>${esc(names.join(" · "))}</span></div>`;
    });
    html += `<button class="btn small" data-go="history">${tr("كل السجل", "Full history")}</button></div>`;
  }
  html += `<button class="btn" data-share>📤 ${tr("شارك تقرير الدورة", "Share the cycle report")}</button>`;
  $("content").innerHTML = html;
}

function renderGuide() {
  const prog = activeProg();
  if (!prog) { $("content").innerHTML = card(tr("مفيش برنامج نشط", "No active program"), "", [goBtn(tr("روح للبرامج", "Go to Programs"), 'data-go="programs"')]); return; }
  let html = `<div class="section-title">${tr("الشرح", "Guide")} · ${esc(L(prog.name))}</div>
    <div class="sub">${tr("شرح مختصر لكل تمرين في برنامجك، عشان تتأكد إنك بتعمله صح.", "A short explanation of each exercise in your program, so you can make sure you do it right.")}</div>`;
  prog.days.forEach(d => {
    html += `<h2 class="sec-h">${esc(L(d.name))} <span class="sub">· ${d.exercises.length} ${tr("تمرين", "exercises")}</span></h2>`;
    d.exercises.forEach(ex => {
      const info = ex.desc || DESC[enOf(ex.name)];
      html += `<div class="card guide-card">
        <div class="ex-head"><span class="ex-name">${esc(L(ex.name))}</span><span class="muscle">${esc(L(ex.muscle))}</span></div>
        ${info ? `<p class="guide-text">${esc(L(info))}</p>` : `<p class="sub">${tr("مفيش شرح لسه لهذا التمرين.", "No description yet for this exercise.")}</p>`}
      </div>`;
    });
  });
  $("content").innerHTML = html;
}


function renderPrograms() {
  const lib = loadLib();
  const doneOf = p => { const c = cycleInfo(p); const cy = c.active || c.lastDone; return cy ? p.days.filter(d => cy.byDay[d.id]).length : 0; };
  let html = `<div class="section-title">${tr("البرامج", "Programs")}</div>
    <button class="btn primary" data-newprog>+ ${tr("برنامج جديد من الصفر", "New program from scratch")}</button>
    <h2 class="sec-h">${tr("برامجي", "My programs")}</h2>`;
  if (!lib.programs.length) html += `<div class="sub">${tr("مفيش برامج لسه. ابدأ ببرنامج جاهز من تحت، أو اعمل برنامجك.", "No programs yet. Start with a ready program below, or build your own.")}</div>`;
  lib.programs.forEach(p => {
    const active = p.id === lib.activeId;
    const done = doneOf(p);
    const pct = p.days.length ? Math.round((done / p.days.length) * 100) : 0;
    html += `<div class="card prog-card ${active ? "is-active" : ""}">
      <div class="prog-head"><strong class="prog-name">${esc(L(p.name))}</strong>${active ? `<span class="badge">✅ ${tr("نشط", "Active")}</span>` : ""}</div>
      <div class="sub">${p.days.length} ${tr("أيام", "days")} · ${targetOf(p)} ${tr("مجموعة في الدورة", "sets per cycle")}</div>
      ${active ? `<div class="vol-bar"><span style="width:${pct}%"></span></div><div class="sub">${tr(`الدورة: ${done} من ${p.days.length} أيام`, `Cycle: ${done} of ${p.days.length} days`)}</div>` : ""}
      <div class="prog-actions">
        ${active ? "" : `<button class="btn small primary" data-activate="${p.id}">${tr("تفعيل", "Activate")}</button>`}
        <button class="btn small" data-editprog="${p.id}">✏️ ${tr("تعديل", "Edit")}</button>
        <button class="btn small" data-dup="${p.id}">📄 ${tr("نسخ", "Copy")}</button>
        <button class="btn small danger" data-delprog="${p.id}">${armed(`delprog|${p.id}`) ? tr("تأكيد؟", "Confirm?") : "🗑️"}</button>
      </div></div>`;
  });
  html += `<h2 class="sec-h">${tr("برامج جاهزة", "Ready programs")}</h2>`;
  TEMPLATES.forEach(t => {
    const names = t.days.map(d => L(d.name)).join(" · ");
    html += `<div class="card tpl-card">
      <strong class="prog-name">${esc(L(t.name))}</strong>
      <div class="sub">${t.days.length} ${tr("أيام", "days")}</div>
      <div class="sub tpl-days">${esc(names)}</div>
      <div class="prog-actions"><button class="btn small primary" data-tpl="${t.id}">${tr("نسخ وتعديل", "Copy and edit")}</button></div></div>`;
  });
  $("content").innerHTML = html;
}


function renderEditor() {
  const lib = loadLib();
  const prog = lib.programs.find(p => p.id === editId);
  if (!prog) { view = "programs"; renderPrograms(); return; }
  let html = `<button class="btn" data-go="programs">← ${tr("رجوع للبرامج", "Back to programs")}</button>
    <div class="section-title">${tr("تعديل البرنامج", "Edit program")}</div>
    <div class="sub">${tr("أي تعديل بيتحفظ فوراً. التسجيلات القديمة مش هتتأثر.", "Changes save instantly. Past sessions are not affected.")}</div>
    <div class="msg" id="editMsg"></div>
    <div class="card form"><label>${tr("اسم البرنامج", "Program name")}<input type="text" value="${esc(L(prog.name))}" data-ed="pname"></label>
      <label>${tr("أول يوم في الدورة", "First day of the cycle")}<select data-ed="startday" style="padding:12px;border-radius:8px;background:var(--input);color:var(--text);border:1px solid var(--border);font-size:1.1rem">${prog.days.map(d => `<option value="${d.id}" ${d.id === prog.startDayId ? "selected" : ""}>${esc(L(d.name))}</option>`).join("")}</select></label></div>`;
  prog.days.forEach(d => {
    html += `<div class="card"><div class="prog-row"><input type="text" value="${esc(L(d.name))}" data-ed="dname" data-day="${d.id}" style="flex:1"><button class="btn small" data-dmove="${d.id}" data-dir="-1">▲</button><button class="btn small" data-dmove="${d.id}" data-dir="1">▼</button><button class="btn small danger" data-delday="${d.id}">${armed(`delday|${d.id}`) ? tr("اضغط تاني", "Tap again") : tr("حذف اليوم", "Delete day")}</button></div>`;
    d.exercises.forEach(ex => {
      html += `<div class="exercise form">
        <label>${tr("اسم التمرين (إنجليزي)", "Exercise name (English)")}<input type="text" value="${esc(enOf(ex.name))}" data-ed="xname" data-day="${d.id}" data-ex="${ex.id}"></label>
        <label>${tr("اسم التمرين بالعربي", "Exercise name (Arabic)")}<input type="text" value="${esc(typeof ex.name === "string" ? "" : (ex.name.ar || ""))}" data-ed="xnamear" data-day="${d.id}" data-ex="${ex.id}"></label>
        <label>${tr("العضلة (إنجليزي)", "Muscle (English)")}<input type="text" value="${esc(enOf(ex.muscle || ""))}" data-ed="xmuscle" data-day="${d.id}" data-ex="${ex.id}"></label>
        <label>${tr("العضلة بالعربي", "Muscle (Arabic)")}<input type="text" value="${esc(typeof ex.muscle === "string" ? "" : ((ex.muscle && ex.muscle.ar) || ""))}" data-ed="xmusclear" data-day="${d.id}" data-ex="${ex.id}"></label>
        <label>${tr("الوصف (إنجليزي)", "Description (English)")}<textarea style="min-height:80px" data-ed="xdescen" data-day="${d.id}" data-ex="${ex.id}">${esc((ex.desc && ex.desc.en) || "")}</textarea></label>
        <label>${tr("الوصف بالعربي", "Description (Arabic)")}<textarea style="min-height:80px" data-ed="xdescar" data-day="${d.id}" data-ex="${ex.id}">${esc((ex.desc && ex.desc.ar) || "")}</textarea></label>
        <label>${tr("الأوزان لكل مجموعة (كجم)", "Weights per set (kg)")}<input type="text" value="${ex.weights.join(", ")}" data-ed="xw" data-day="${d.id}" data-ex="${ex.id}"></label>
        <label>${tr("نوع التمرين", "Exercise type")}<select data-ed="xunit" data-day="${d.id}" data-ex="${ex.id}" style="padding:10px;border-radius:8px;background:var(--input);color:var(--text);border:1px solid var(--border)"><option value="reps" ${ex.unit === "sec" ? "" : "selected"}>${tr("تكرارات", "Reps")}</option><option value="sec" ${ex.unit === "sec" ? "selected" : ""}>${tr("وقت (ثواني)", "Time (seconds)")}</option></select></label>
        <label>${tr("وقت الراحة بعد كل مجموعة (ثواني)", "Rest after each set (seconds)")}<input type="number" min="0" max="600" value="${ex.rest || ""}" placeholder="240" data-ed="xrest" data-day="${d.id}" data-ex="${ex.id}"></label>
        <button class="btn small danger" data-xdel="${ex.id}" data-day="${d.id}">${armed(`xdel|${ex.id}`) ? tr("اضغط تاني", "Tap again") : tr("حذف التمرين", "Delete exercise")}</button>
      </div>`;
    });
    html += `<div class="exercise form">
        <label>${tr("اسم تمرين جديد", "New exercise name")}<input type="text" id="nx-name-${d.id}"></label>
        <label>${tr("الاسم بالعربي", "Arabic name")}<input type="text" id="nx-nameAr-${d.id}"></label>
        <label>${tr("العضلة", "Muscle")}<input type="text" id="nx-muscle-${d.id}"></label>
        <label>${tr("الأوزان (مثال: 55, 55)", "Weights (e.g. 55, 55)")}<input type="text" id="nx-w-${d.id}"></label>
        <button class="btn small primary" data-xadd="${d.id}">${tr("إضافة تمرين", "Add exercise")}</button>
      </div></div>`;
  });
  html += `<button class="btn primary" data-addday="${prog.id}">+ ${tr("يوم جديد", "New day")}</button>`;
  const keepScroll = window.scrollY;
  $("content").innerHTML = html;
  window.scrollTo(0, keepScroll);
  attachEditorAutocomplete();
}

function renderDrawerStats() {
  const prog = activeProg();
const BRAND_HTML = `<div class="drawer-brand" style="display:flex;align-items:center;gap:12px;min-height:56px;margin:0 0 18px;"><img src="icons/icon-192-v2.png" alt="GEDO FIT" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:12px;flex-shrink:0;" onerror="this.style.display='none'"><div class="drawer-title" style="background:none;-webkit-background-clip:border-box;background-clip:border-box;color:#ffffff;font-size:1.25rem;font-weight:900;margin:0;">GEDO FIT</div></div>`;
  const box = $("drawerStats");
  if (!prog) { box.innerHTML = BRAND_HTML + `<div class="drawer-stats">${tr("مفيش برنامج نشط", "No active program")}</div>`; return; }
  const { active, lastDone } = cycleInfo(prog);
  const cyc = active || lastDone;
  const done = cyc ? prog.days.filter(d => cyc.byDay[d.id]).length : 0;
  const state = cyc ? (active ? tr("جارية", "in progress") : tr("اكتملت", "completed")) : tr("لسه ما بدأتش", "not started");
  box.innerHTML = BRAND_HTML + `<div class="drawer-stats"><div style="font-weight:800">${tr("الدورة", "Cycle")}: ${done} / ${prog.days.length} ${tr("أيام", "days")}</div><div class="sub">${state}</div></div>`;
}

// ============ Body measurements ============
const bmiOf = (w, h) => Math.round((w / ((h / 100) ** 2)) * 10) / 10;
function bmiCat(b) {
  if (b < 18.5) return tr("نقص وزن", "Underweight");
  if (b < 25) return tr("وزن طبيعي", "Normal");
  if (b < 30) return tr("زيادة وزن", "Overweight");
  return tr("سمنة", "Obese");
}
// Stored on this device, newest first. The first measurement (today's) is added once.
function loadMeasures() {
  let list = get("wl-measures-v1", null);
  if (!list) {
    list = [];
    put("wl-measures-v1", list);
  }
  return list;
}
function updateBmi() {
  const el = $("mBmi");
  if (!el) return;
  const h = parseFloat($("mH").value), w = parseFloat($("mW").value);
  el.textContent = h > 0 && w > 0 ? `BMI: ${bmiOf(w, h)} · ${bmiCat(bmiOf(w, h))}` : "";
}
// Line chart of weight over time (oldest on the left).
function weightChart(list) {
  if (list.length < 2) return `<div class="sub">${tr("محتاج قياسين على الأقل عشان يظهر الرسم.", "You need at least two measurements to show the chart.")}</div>`;
  const pts = [...list].reverse();
  const ws = pts.map(m => m.weight);
  const min = Math.min(...ws), max = Math.max(...ws), span = max - min || 1;
  const W = 300, H = 150, P = 28;
  const x = i => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = w => H - P - ((w - min) / span) * (H - 2 * P);
  const line = pts.map((m, i) => `${x(i).toFixed(1)},${y(m.weight).toFixed(1)}`).join(" ");
  const dots = pts.map((m, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(m.weight).toFixed(1)}" r="4" fill="#2563eb"/>
    <text x="${x(i).toFixed(1)}" y="${(y(m.weight) - 9).toFixed(1)}" font-size="11" class="wc-val" text-anchor="middle">${m.weight}</text>
    <text x="${x(i).toFixed(1)}" y="${H - 6}" font-size="9" class="wc-date" text-anchor="middle">${m.date.slice(5)}</text>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="direction:ltr"><polyline points="${line}" fill="none" stroke="#2563eb" stroke-width="2.5"/>${dots}</svg>`;
}

function renderMeasures() {
  const list = loadMeasures();
  const prevH = list.length ? list[0].height : "";
  const latest = list[0], first = list[list.length - 1];
  const tile = (ico, val, lbl, hint = "") =>
    `<div class="stat"><div class="stat-ico">${ico}</div><div class="stat-val">${val}</div><div class="stat-lbl">${lbl}</div>${hint ? `<div class="hint">${hint}</div>` : ""}</div>`;
  const bmiColor = b => (b < 18.5 || b >= 25 ? "var(--amber)" : "var(--green)");
  const arrow = v => (v > 0 ? "▲" : v < 0 ? "▼" : "•");

  let html = `<div class="section-title">${tr("القياسات", "Measurements")}</div>`;
  if (latest) {
    const dw = list.length >= 2 ? latest.weight - first.weight : null;
    html += `<div class="dash-grid">
      ${tile("⚖️", `${latest.weight} kg`, tr("آخر وزن", "Latest weight"), tr(`بتاريخ ${latest.date}`, `on ${latest.date}`))}
      ${tile("📐", `<span style="color:${bmiColor(latest.bmi)}">${latest.bmi}</span>`, "BMI", bmiCat(latest.bmi))}
      ${dw === null
        ? tile("📉", "—", tr("التغير", "Change"), tr("محتاج قياسين على الأقل", "Needs two measurements"))
        : tile(arrow(dw), `${dw > 0 ? "+" : ""}${dw.toFixed(1)} kg`, tr("من أول قياس", "since the first one"), `${first.date}`)}
      ${tile("🗓️", list.length, tr("قياس مسجّل", "measurements logged"))}
    </div>`;
  }
  html += `<div class="card"><h2>${tr("رسم الوزن", "Weight chart")}</h2>${weightChart(list)}</div>`;
  html += `<div class="card form"><h2>${tr("قياس جديد", "New measurement")}</h2>
      <label>${tr("التاريخ", "Date")}<input type="date" id="mDate" value="${todayKey()}" lang="en-GB" dir="ltr"></label>
      <label>${tr("الطول (سم)", "Height (cm)")}<input type="number" id="mH" step="0.1" inputmode="decimal" value="${prevH}"></label>
      <label>${tr("الوزن (كجم)", "Weight (kg)")}<input type="number" id="mW" step="0.1" inputmode="decimal"></label>
      <div class="sub" id="mBmi"></div>
      <button class="btn primary" data-msave>${tr("💾 احفظ القياس", "💾 Save measurement")}</button>
      <div class="msg" id="mMsg"></div>
    </div>`;
  if (!list.length) {
    html += `<div class="sub">${tr(`${youPre("، ")}مفيش قياسات لسه. سجّل أول قياس عشان تبدأ تتابع.`, `${youPre("")}no measurements yet. Log your first one to start tracking.`)}</div>`;
  } else {
    html += `<div class="card"><h2>${tr("كل القياسات", "All measurements")}</h2>`;
    list.forEach((m, i) => {
      const prev = list[i + 1];
      const diff = prev ? m.weight - prev.weight : null;
      html += `<div class="tl-row">
        <div class="tl-date">${esc(m.date)}</div>
        <div class="tl-main"><b>${m.weight} kg</b> · BMI <span style="color:${bmiColor(m.bmi)}">${m.bmi}</span> · <span class="sub">${bmiCat(m.bmi)}</span></div>
        <div class="tl-delta">${diff === null ? "" : `${arrow(diff)} ${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}</div>
        <button class="btn small danger" data-mdel="${m.id}">${armed(`mdel|${m.id}`) ? tr("تأكيد؟", "Confirm?") : "✕"}</button>
      </div>`;
    });
    html += `</div>`;
  }
  $("content").innerHTML = html;
  updateBmi();
}

// Number of saved workouts so far (a session is one saved day).
function savedSessionCount() {
  return Object.values(savedAll()).reduce((n, days) => n + Object.values(days || {}).filter(Boolean).length, 0);
}
const BACKUP_EVERY_SESSIONS = 5;
// Reminder to take a backup after every few saved workouts, since all data lives in this browser.
function renderBackupReminder() {
  const total = savedSessionCount();
  if (!total) return;
  const atBackup = get("wl-backup-sessions", 0);
  if (total - atBackup >= BACKUP_EVERY_SESSIONS) $("banner").innerHTML += `<div class="banner">${tr(`سجلت ${total - atBackup} تمارين من آخر نسخة احتياطية. خد نسخة من السجل.`, `You have ${total - atBackup} workouts since your last backup. Take one from History.`)}</div>`;
}
// Reminder every two weeks.
function renderMeasureReminder() {
  const list = loadMeasures();
  if (!list.length) return;
  const gap = dayDiff(list[0].date, todayKey());
  if (gap >= 14) $("banner").innerHTML += `<div class="banner">${tr(`آخر قياس كان من ${gap} يوم. وقت القياس الجاي.`, `Last measurement was ${gap} days ago. Time for the next one.`)}</div>`;
}

// Side-menu order chosen by the user (saved on the phone).
let drawerEdit = false;
function renderDrawer() {
  const base = [
    { id: "dashboard", icon: "🏠", label: tr("الرئيسية", "Home") },
    { id: "day", icon: "🏋️", label: tr("التمرين", "Workout") },
    { id: "history", icon: "📋", label: tr("السجل", "History") },
    { id: "programs", icon: "📚", label: tr("البرامج", "Programs") },
    { id: "measures", icon: "📏", label: tr("القياسات", "Measurements") },
    { id: "guide", icon: "📖", label: tr("الشرح", "Guide") },
    { id: "settings", icon: "⚙️", label: tr("الإعدادات", "Settings") }
  ];
  const saved = get("wl-drawer-order-v1", []);
  const rank = id => { const k = saved.indexOf(id); return k < 0 ? 999 + base.findIndex(b => b.id === id) : k; };
  const items = [...base].sort((a, b) => rank(a.id) - rank(b.id));
  const orderBtns = (id, i) => `<div class="dr-row"><button class="drawer-item" disabled>${items.find(x => x.id === id).icon} ${items.find(x => x.id === id).label}</button><button class="btn small" data-dr-up="${id}" ${i === 0 ? "disabled" : ""}>▲</button><button class="btn small" data-dr-down="${id}" ${i === items.length - 1 ? "disabled" : ""}>▼</button></div>`;
  $("drawerItems").innerHTML = `<button class="btn small" data-dr-edit style="margin-bottom:8px;">↕️ ${drawerEdit ? tr("تم", "Done") : tr("ترتيب القائمة", "Reorder menu")}</button>` + (drawerEdit ? items.map((x, i) => orderBtns(x.id, i)).join("") : items.map(i => `<button class="drawer-item ${view === i.id || (view === "editor" && i.id === "programs") ? "active" : ""}" data-nav="${i.id}">${i.icon} ${i.label}</button>`).join(""))
    + `<button class="drawer-item" data-open-guide>📘 ${tr("دليل الاستخدام", "User guide")}</button>`
    + `<a class="drawer-item" href="https://wa.me/201069530726" target="_blank" rel="noopener">💬 ${tr("تواصل مع المطور", "Contact the developer")}</a>`
    + `<a class="drawer-item" href="https://coach-gedo.vercel.app/" target="_blank" rel="noopener">🏋️ ${tr("اشترك مع الكابتن جدو", "Train with Coach Gedo")}</a>`
    + `<div class="sub" style="padding:6px 12px;">${tr("التطبيق مجاني بالكامل. الاشتراك مع الكابتن اختياري.", "The app is completely free. Coaching with the captain is optional.")}</div>`;
  const bottomItems = [
    { id: "dashboard", icon: "🏠", label: tr("الرئيسية", "Home") },
    { id: "day", icon: "🏋️", label: tr("التمرين", "Workout") },
    { id: "history", icon: "📋", label: tr("السجل", "History") },
    { id: "settings", icon: "⚙️", label: tr("الإعدادات", "Settings") }
  ];
  // The back arrow is always there; on Home it opens the side menu.
  const backItem = `<button class="bn-item" data-nav="__back"><span>→</span><small>${tr("رجوع", "Back")}</small></button>`;
  $("bottomNav").innerHTML = bottomItems.map(i => `<button class="bn-item ${view === i.id ? "active" : ""}" data-nav="${i.id}"><span>${i.icon}</span><small>${i.label}</small></button>`).join("") + backItem;
  placeBottomPill();
  $("histBtn").textContent = "📋 " + tr("السجل", "History");
  renderDrawerStats();
}

// Moves the glass indicator under the active tab. Lives outside the nav, so re-renders don't reset it.
// Wobble (SVG displacement) only runs on capable devices and when motion is allowed.
function placeBottomPill() {
  const pill = $("bnPill"), nav = $("bottomNav");
  const act = nav.querySelector(".bn-item.active");
  if (!act) { pill.style.opacity = "0"; return; }
  const r = act.getBoundingClientRect(), n = nav.getBoundingClientRect();
  const moved = pill.style.transform !== `translateX(${r.left}px)`;
  pill.style.opacity = "1";
  pill.style.top = (n.top + 6) + "px";
  pill.style.height = (n.height - 12) + "px";
  pill.style.width = r.width + "px";
  pill.style.transform = `translateX(${r.left}px)`;
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (moved && !calm && (navigator.hardwareConcurrency || 4) >= 4) {
    pill.classList.add("bn-liquid");
    clearTimeout(placeBottomPill.t);
    placeBottomPill.t = setTimeout(() => pill.classList.remove("bn-liquid"), 520);
  }
}
window.addEventListener("resize", () => { if ($("bnPill")) placeBottomPill(); });
function renderBanner() {
  const saved = savedAll();
  const dates = Object.keys(saved).filter(d => Object.values(saved[d] || {}).some(Boolean)).sort();
  if (!dates.length) { $("banner").innerHTML = ""; return; }
  const gap = dayDiff(dates[dates.length - 1], todayKey());
  $("banner").innerHTML = gap >= 4 ? `<div class="banner">${tr(`آخر تسجيل كان من ${gap} أيام. لو اتمرنت، سجّل التمرين.`, `Last logged ${gap} days ago. If you trained, log it.`)}</div>` : "";
}
function updateDateLabel() {
  const v = $("dateInput").value;
  if (!v) return;
  const [y, m, d] = v.split("-");
  const wd = new Date(v + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { weekday: "long" });
  $("dateLabel").textContent = `${wd} ${d}/${m}/${y}`;
}
function renderDayTabs() {
  const prog = activeProg();
  const bar = $("daytabs");
  if (view !== "day" || !prog) { bar.innerHTML = ""; return; }
  bar.innerHTML = prog.days.map(d => `<button class="tab ${d.id === curDay ? "active" : ""}" data-day="${d.id}">${esc(L(d.name))}</button>`).join("");
}
// Keeps the screen on while logging a workout (day view). Released everywhere else.
let wakeLock = null;
async function syncWakeLock() {
  const want = view === "day" && !document.hidden && "wakeLock" in navigator;
  if (want && !wakeLock) {
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch (e) { wakeLock = null; }
  } else if (!want && wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}
function refreshAll() {
  document.body.dataset.view = view;

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $("langBtn").textContent = tr("English", "عربي");
  const prog = activeProg();
  $("subtitle").textContent = prog
    ? `${esc(L(prog.name))} · ${targetOf(prog)} ${tr("مجموعة في الأسبوع", "sets/week")}`
    : tr("مفيش برنامج نشط", "No active program");
  updateDateLabel();
  renderCardio();
  renderTabsAndDrawer();
  syncWakeLock();
}
function renderTabsAndDrawer() {
  renderDrawer();
  renderDayTabs();
  renderBanner();
  renderMeasureReminder();
  renderBackupReminder();
  if (view === "dashboard") renderDashboard();
  else if (view === "day") renderDay();
  else if (view === "history") renderHistory();
  else if (view === "programs") renderPrograms();
  else if (view === "editor") renderEditor();
  else if (view === "guide") renderGuide();
  else if (view === "settings") renderSettings();
  else if (view === "measures") renderMeasures();
  updateTimerUI();
}
// Leaving a screen cancels any pending two-tap confirmation, so a stale "tap again" never fires later.
// In-app back: remembers the pages you came from (the arrow in the bottom bar uses it).
let navStack = [], navBack = false;
function go(v) {
  pend.k = null;
  if (v !== view && !navBack) { navStack.push(view); if (navStack.length > 30) navStack.shift(); }
  view = v;
  refreshAll();
}
function goBack() {
  if (view === "dashboard" && !navStack.length) { setDrawer(true); return; }   // on Home: open the side menu
  const prev = navStack.pop();
  navBack = true; go(prev || "dashboard"); navBack = false;
}

// Exercise library: [English name, Arabic name, primary muscle, equipment]
// Exercise library: [English name, Arabic name, primary muscle, equipment]
const EXERCISE_LIBRARY = [
  ["Barbell Bench Press", "ضغط صدر بالبار", "Pectoralis Major", "Barbell"],
  ["Incline Barbell Bench Press", "ضغط صدر مائل بالبار", "Upper Pectoralis Major", "Barbell"],
  ["Decline Barbell Bench Press", "ضغط صدر مائل لأسفل بالبار", "Lower Pectoralis Major", "Barbell"],
  ["Dumbbell Bench Press", "ضغط صدر بالدمبل", "Pectoralis Major", "Dumbbell"],
  ["Incline Dumbbell Press", "ضغط صدر مائل بالدمبل", "Upper Pectoralis Major", "Dumbbell"],
  ["Decline Dumbbell Press", "ضغط صدر منخفض بالدمبل", "Lower Pectoralis Major", "Dumbbell"],
  ["Dumbbell Fly", "تفتيح صدر بالدمبل", "Pectoralis Major", "Dumbbell"],
  ["Incline Dumbbell Fly", "تفتيح صدر مائل بالدمبل", "Upper Pectoralis Major", "Dumbbell"],
  ["Cable Chest Fly", "تفتيح صدر بالكابل", "Pectoralis Major", "Cable"],
  ["High-to-Low Cable Fly", "تفتيح كابل من أعلى لأسفل", "Lower Pectoralis Major", "Cable"],
  ["Low-to-High Cable Fly", "تفتيح كابل من أسفل لأعلى", "Upper Pectoralis Major", "Cable"],
  ["Pec Deck Fly", "تفتيح جهاز الفراشة", "Pectoralis Major", "Machine"],
  ["Chest Press Machine", "ضغط صدر على الجهاز", "Pectoralis Major", "Machine"],
  ["Incline Chest Press Machine", "ضغط صدر مائل على الجهاز", "Upper Pectoralis Major", "Machine"],
  ["Push-Up", "ضغط أرضي", "Pectoralis Major", "Bodyweight"],
  ["Wide-Grip Push-Up", "ضغط أرضي بقبضة واسعة", "Pectoralis Major", "Bodyweight"],
  ["Diamond Push-Up", "ضغط أرضي دايموند", "Triceps Brachii", "Bodyweight"],
  ["Chest Dip", "متوازي للصدر", "Pectoralis Major", "Bodyweight"],
  ["Conventional Deadlift", "ديدليفت تقليدي", "Gluteus Maximus", "Barbell"],
  ["Romanian Deadlift", "ديدليفت روماني", "Hamstrings", "Barbell"],
  ["Barbell Bent-Over Row", "سحب بار منحني", "Latissimus Dorsi", "Barbell"],
  ["Pendlay Row", "سحب بندلاي", "Latissimus Dorsi", "Barbell"],
  ["Underhand Barbell Row", "سحب بار قبضة عكسية", "Latissimus Dorsi", "Barbell"],
  ["One-Arm Dumbbell Row", "سحب دمبل بذراع واحدة", "Latissimus Dorsi", "Dumbbell"],
  ["Chest-Supported Row", "سحب مع إسناد الصدر", "Rhomboids", "Dumbbell/Machine"],
  ["Seated Cable Row", "سحب أرضي بالكابل", "Latissimus Dorsi", "Cable"],
  ["Close-Grip Seated Row", "سحب أرضي قبضة ضيقة", "Latissimus Dorsi", "Cable"],
  ["Wide-Grip Seated Row", "سحب أرضي قبضة واسعة", "Rhomboids", "Cable"],
  ["Lat Pulldown", "سحب علوي", "Latissimus Dorsi", "Cable/Machine"],
  ["Wide-Grip Lat Pulldown", "سحب علوي قبضة واسعة", "Latissimus Dorsi", "Cable/Machine"],
  ["Close-Grip Lat Pulldown", "سحب علوي قبضة ضيقة", "Latissimus Dorsi", "Cable/Machine"],
  ["Underhand Lat Pulldown", "سحب علوي قبضة عكسية", "Latissimus Dorsi", "Cable/Machine"],
  ["Pull-Up", "عقلة قبضة علوية", "Latissimus Dorsi", "Bodyweight"],
  ["Chin-Up", "عقلة قبضة سفلية", "Latissimus Dorsi", "Bodyweight"],
  ["Neutral-Grip Pull-Up", "عقلة قبضة محايدة", "Latissimus Dorsi", "Bodyweight"],
  ["Assisted Pull-Up", "عقلة بمساعدة الجهاز", "Latissimus Dorsi", "Machine"],
  ["Straight-Arm Pulldown", "سحب كابل بذراع مستقيمة", "Latissimus Dorsi", "Cable"],
  ["Machine Row", "سحب ظهر على الجهاز", "Latissimus Dorsi", "Machine"],
  ["T-Bar Row", "سحب تي بار", "Latissimus Dorsi", "Barbell/Machine"],
  ["Back Extension", "تمديد الظهر", "Erector Spinae", "Bodyweight/Bench"],
  ["Reverse Hyperextension", "تمديد الورك العكسي", "Gluteus Maximus", "Machine"],
  ["Dumbbell Pullover", "بول أوفر بالدمبل", "Latissimus Dorsi", "Dumbbell"],
  ["Overhead Barbell Press", "ضغط كتف بالبار", "Anterior Deltoid", "Barbell"],
  ["Seated Dumbbell Shoulder Press", "ضغط كتف جالس بالدمبل", "Anterior Deltoid", "Dumbbell"],
  ["Arnold Press", "ضغط أرنولد", "Anterior Deltoid", "Dumbbell"],
  ["Machine Shoulder Press", "ضغط كتف على الجهاز", "Anterior Deltoid", "Machine"],
  ["Dumbbell Lateral Raise", "رفرفة جانبي بالدمبل", "Lateral Deltoid", "Dumbbell"],
  ["Cable Lateral Raise", "رفرفة جانبي بالكابل", "Lateral Deltoid", "Cable"],
  ["Machine Lateral Raise", "رفرفة جانبي على الجهاز", "Lateral Deltoid", "Machine"],
  ["Front Dumbbell Raise", "رفرفة أمامي بالدمبل", "Anterior Deltoid", "Dumbbell"],
  ["Cable Front Raise", "رفرفة أمامي بالكابل", "Anterior Deltoid", "Cable"],
  ["Reverse Dumbbell Fly", "رفرفة خلفي بالدمبل", "Posterior Deltoid", "Dumbbell"],
  ["Reverse Pec Deck", "رفرفة خلفي على الجهاز", "Posterior Deltoid", "Machine"],
  ["Face Pull", "سحب الوجه بالكابل", "Posterior Deltoid", "Cable"],
  ["Upright Row", "سحب رأسي", "Lateral Deltoid", "Barbell/Cable"],
  ["Barbell Shrug", "هز الكتفين بالبار", "Upper Trapezius", "Barbell"],
  ["Dumbbell Shrug", "هز الكتفين بالدمبل", "Upper Trapezius", "Dumbbell"],
  ["Cable Shrug", "هز الكتفين بالكابل", "Upper Trapezius", "Cable"],
  ["Barbell Curl", "بايسبس بالبار", "Biceps Brachii", "Barbell"],
  ["EZ-Bar Curl", "بايسبس ببار EZ", "Biceps Brachii", "EZ Bar"],
  ["Dumbbell Curl", "بايسبس بالدمبل", "Biceps Brachii", "Dumbbell"],
  ["Alternating Dumbbell Curl", "بايسبس دمبل بالتبادل", "Biceps Brachii", "Dumbbell"],
  ["Hammer Curl", "هامر كيرل", "Brachialis", "Dumbbell"],
  ["Cross-Body Hammer Curl", "هامر كيرل متقاطع", "Brachialis", "Dumbbell"],
  ["Preacher Curl", "بريشر كيرل", "Biceps Brachii", "EZ Bar/Dumbbell/Machine"],
  ["Concentration Curl", "تركيز بايسبس", "Biceps Brachii", "Dumbbell"],
  ["Incline Dumbbell Curl", "بايسبس دمبل على بنش مائل", "Biceps Brachii", "Dumbbell"],
  ["Cable Biceps Curl", "بايسبس بالكابل", "Biceps Brachii", "Cable"],
  ["Bayesian Cable Curl", "بايسبس كابل من خلف الجسم", "Biceps Brachii", "Cable"],
  ["Spider Curl", "سبايدر كيرل", "Biceps Brachii", "EZ Bar/Dumbbell"],
  ["Reverse Curl", "كيرل قبضة عكسية", "Brachioradialis", "EZ Bar/Barbell"],
  ["Wrist Curl", "ثني الرسغ", "Wrist Flexors", "Barbell/Dumbbell"],
  ["Reverse Wrist Curl", "ثني الرسغ العكسي", "Wrist Extensors", "Barbell/Dumbbell"],
  ["Close-Grip Bench Press", "بنش قبضة ضيقة", "Triceps Brachii", "Barbell"],
  ["Skull Crusher", "سكَل كراشر", "Triceps Brachii", "EZ Bar/Dumbbell"],
  ["Lying Triceps Extension", "تمديد ترايسبس مستلقي", "Triceps Brachii", "EZ Bar/Dumbbell"],
  ["Overhead Dumbbell Triceps Extension", "تمديد ترايسبس فوق الرأس بالدمبل", "Triceps Long Head", "Dumbbell"],
  ["Cable Triceps Pushdown", "دفع ترايسبس بالكابل", "Triceps Brachii", "Cable"],
  ["Rope Triceps Pushdown", "دفع ترايسبس بالحبل", "Triceps Brachii", "Cable"],
  ["Reverse-Grip Triceps Pushdown", "دفع ترايسبس قبضة عكسية", "Triceps Brachii", "Cable"],
  ["Single-Arm Cable Pushdown", "دفع ترايسبس بذراع واحدة", "Triceps Brachii", "Cable"],
  ["Triceps Kickback", "ركلة ترايسبس", "Triceps Brachii", "Dumbbell/Cable"],
  ["Bench Dip", "متوازي على البنش", "Triceps Brachii", "Bodyweight/Bench"],
  ["Parallel Bar Dip", "متوازي", "Triceps Brachii", "Bodyweight"],
  ["Barbell Back Squat", "سكوات بالبار خلفي", "Quadriceps", "Barbell"],
  ["Barbell Front Squat", "سكوات أمامي بالبار", "Quadriceps", "Barbell"],
  ["Goblet Squat", "سكوات جولبت", "Quadriceps", "Dumbbell/Kettlebell"],
  ["Hack Squat", "هاك سكوات", "Quadriceps", "Machine"],
  ["Smith Machine Squat", "سكوات جهاز سميث", "Quadriceps", "Smith Machine"],
  ["Leg Press", "ضغط الأرجل", "Quadriceps", "Machine"],
  ["Single-Leg Leg Press", "ضغط رجل واحدة", "Quadriceps", "Machine"],
  ["Leg Extension", "فرد الأرجل", "Quadriceps", "Machine"],
  ["Seated Leg Curl", "ثني الأرجل جالس", "Hamstrings", "Machine"],
  ["Lying Leg Curl", "ثني الأرجل مستلقي", "Hamstrings", "Machine"],
  ["Standing Leg Curl", "ثني الأرجل واقف", "Hamstrings", "Machine"],
  ["Bulgarian Split Squat", "سكوات بلغاري", "Quadriceps", "Dumbbell/Bodyweight"],
  ["Walking Lunge", "اندفاع أثناء المشي", "Quadriceps", "Dumbbell/Bodyweight"],
  ["Reverse Lunge", "اندفاع خلفي", "Gluteus Maximus", "Dumbbell/Bodyweight"],
  ["Forward Lunge", "اندفاع أمامي", "Quadriceps", "Dumbbell/Bodyweight"],
  ["Step-Up", "صعود على صندوق", "Quadriceps", "Box/Dumbbell"],
  ["Barbell Hip Thrust", "دفع الورك بالبار", "Gluteus Maximus", "Barbell"],
  ["Glute Bridge", "جسر الأرداف", "Gluteus Maximus", "Bodyweight/Barbell"],
  ["Cable Glute Kickback", "ركلة أرداف بالكابل", "Gluteus Maximus", "Cable"],
  ["Hip Abduction Machine", "فتح الفخذين على الجهاز", "Gluteus Medius", "Machine"],
  ["Cable Hip Abduction", "فتح الورك بالكابل", "Gluteus Medius", "Cable"],
  ["Hip Adduction Machine", "ضم الفخذين على الجهاز", "Hip Adductors", "Machine"],
  ["Cable Hip Adduction", "ضم الورك بالكابل", "Hip Adductors", "Cable"],
  ["Sumo Deadlift", "ديدليفت سومو", "Gluteus Maximus", "Barbell"],
  ["Good Morning", "تمرين جود مورنينج", "Hamstrings", "Barbell"],
  ["Single-Leg Romanian Deadlift", "ديدليفت روماني رجل واحدة", "Hamstrings", "Dumbbell/Barbell"],
  ["Standing Calf Raise", "رفع السمانة واقف", "Gastrocnemius", "Machine/Bodyweight"],
  ["Seated Calf Raise", "رفع السمانة جالس", "Soleus", "Machine"],
  ["Leg Press Calf Raise", "رفع السمانة على جهاز ضغط الأرجل", "Gastrocnemius", "Machine"],
  ["Tibialis Raise", "رفع مشط القدم", "Tibialis Anterior", "Bodyweight/Machine"],
  ["Crunch", "كرنش", "Rectus Abdominis", "Bodyweight"],
  ["Cable Crunch", "كرنش بالكابل", "Rectus Abdominis", "Cable"],
  ["Decline Sit-Up", "تمرين بطن على بنش مائل", "Rectus Abdominis", "Bench/Bodyweight"],
  ["Reverse Crunch", "كرنش عكسي", "Rectus Abdominis", "Bodyweight"],
  ["Hanging Knee Raise", "رفع الركبتين معلقاً", "Rectus Abdominis", "Pull-Up Bar"],
  ["Hanging Leg Raise", "رفع الرجلين معلقاً", "Rectus Abdominis", "Pull-Up Bar"],
  ["Captain's Chair Knee Raise", "رفع الركبتين على كرسي البطن", "Rectus Abdominis", "Captain's Chair"],
  ["Plank", "بلانك", "Transverse Abdominis", "Bodyweight"],
  ["Side Plank", "بلانك جانبي", "Obliques", "Bodyweight"],
  ["Ab Wheel Rollout", "رول أوت بالعجلة", "Rectus Abdominis", "Ab Wheel"],
  ["Pallof Press", "بالوف برس", "Obliques", "Cable/Band"],
  ["Russian Twist", "لف روسي", "Obliques", "Bodyweight/Plate"],
  ["Bicycle Crunch", "كرنش الدراجة", "Rectus Abdominis", "Bodyweight"],
  ["Mountain Climber", "متسلق الجبل", "Core", "Bodyweight"],
  ["Bird Dog", "بيرد دوج", "Erector Spinae", "Bodyweight"],
  ["Dead Bug", "ديد بج", "Transverse Abdominis", "Bodyweight"],
  ["Treadmill Walking", "مشي على السير", "Cardiovascular System", "Treadmill"],
  ["Treadmill Running", "جري على السير", "Cardiovascular System", "Treadmill"],
  ["Stationary Bike", "دراجة ثابتة", "Cardiovascular System", "Exercise Bike"],
  ["Elliptical Trainer", "جهاز إليبتيكال", "Cardiovascular System", "Elliptical"],
  ["Rowing Machine", "جهاز التجديف", "Cardiovascular System", "Rowing Machine"],
  ["Stair Climber", "جهاز صعود السلم", "Cardiovascular System", "Stair Climber"]
];
const MUSCLE_AR = {"Adductors": "المقربات", "Anterior Deltoid": "الكتف الأمامي", "Biceps Brachii": "البايسبس", "Brachialis": "العضلة العضدية", "Brachioradialis": "عضلة العضد الكعبرية", "Cardiovascular System": "الكارديو", "Core": "الكور", "Erector Spinae": "عضلات الظهر المستقيمة", "External Rotators": "عضلات الكتف الخارجية", "Gastrocnemius": "عضلة السمانة", "Gluteus Maximus": "الأرداف", "Gluteus Medius": "الأرداف الوسطى", "Gluteus Minimus": "الأرداف الصغرى", "Hamstrings": "الفخذ الخلفي", "Hip Adductors": "المقربات", "Lateral Deltoid": "الكتف الجانبي", "Latissimus Dorsi": "عرض الظهر", "Lower Pectoralis Major": "الصدر السفلي", "Middle Trapezius": "الترابيس الأوسط", "Multifidus": "عضلات الظهر العميقة", "Obliques": "عضلات البطن الجانبية", "Pectoralis Major": "الصدر", "Posterior Deltoid": "الكتف الخلفي", "Quadriceps": "الفخذ الأمامي", "Rectus Abdominis": "البطن", "Rhomboids": "المعينات", "Soleus": "عضلة السمانة السفلية", "Tibialis Anterior": "الساق الأمامية", "Transverse Abdominis": "البطن العميقة", "Triceps Brachii": "الترايسبس", "Triceps Long Head": "الترايسبس (Long Head)", "Upper Pectoralis Major": "الصدر العلوي", "Upper Trapezius": "الترابيس العلوي", "Wrist Extensors": "باسطات الرسغ", "Wrist Flexors": "قابضات الرسغ"};

// ============ Exercise autocomplete ============
const normQ = s => String(s).toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const CUSTOM_KEY = "wl-custom-exercises-v1";
const makeItem = (en, ar, muscle, equipment, custom) => ({
  en, ar: ar || en, muscle, equipment: equipment || "", custom: !!custom,
  hay: normQ([en, ar || "", muscle.en || "", muscle.ar || "", equipment || ""].join(" "))
});
const LIB_ITEMS = EXERCISE_LIBRARY.map(([en, ar, mEn, eq]) =>
  makeItem(en, ar, { en: mEn, ar: MUSCLE_AR[mEn] || mEn }, eq, false));
// Library + the exercises this user added themselves.
const allItems = () => [...LIB_ITEMS, ...get(CUSTOM_KEY, []).map(c => makeItem(c.en, c.ar, c.muscle, "", true))];
// Dice similarity on letter pairs, used to suggest close names when nothing matches exactly.
function nameSimilarity(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  const pairs = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
  const A = pairs(a), B = pairs(b);
  let common = 0;
  for (const [g, c] of A) common += Math.min(c, B.get(g) || 0);
  return (2 * common) / ((a.length - 1) + (b.length - 1));
}
// Matches any part of the name (Arabic or English) or the muscle. Returns { items, approx }.
function searchLibrary(query) {
  const q = normQ(query);
  if (!q) return { items: [], approx: false };
  const items = allItems();
  const tokens = q.split(" ");
  const exact = items.filter(it => tokens.every(t => it.hay.includes(t)))
    .sort((x, y) => (normQ(y.en).startsWith(q) - normQ(x.en).startsWith(q)) || x.en.localeCompare(y.en));
  if (exact.length) return { items: exact.slice(0, 8), approx: false };
  const close = items
    .map(it => ({ it, score: Math.max(nameSimilarity(q, normQ(it.en)), nameSimilarity(q, normQ(it.ar))) }))
    .filter(x => x.score >= 0.35).sort((a, b) => b.score - a.score).slice(0, 5).map(x => x.it);
  return { items: close, approx: close.length > 0 };
}
// Latest saved performance of an exercise, looked up by its standard English name.
function lastPerfForName(en) {
  const data = logAll(), snaps = get("wl-snap-v1", {});
  for (const d of Object.keys(data).sort().reverse()) {
    for (const dayId of Object.keys(data[d] || {})) {
      const ex = (((snaps[d] || {})[dayId] || {}).exercises || []).find(x => enOf(x.name) === en);
      if (!ex) continue;
      const sets = Object.entries(data[d][dayId])
        .filter(([k, e]) => keyEx(k) === ex.id && (e.reps !== "" || e.done))
        .map(([k, e]) => ({ si: keySi(k), e })).sort((a, b) => a.si - b.si);
      if (sets.length) return { date: d, sets, ex };
    }
  }
  return null;
}
// Reads the muscle typed or picked in a field: { en, ar } or null when empty.
function muscleFromEl(el) {
  if (!el) return null;
  if (el.dataset.en) return { en: el.dataset.en, ar: el.dataset.ar || el.dataset.en };
  const v = el.value.trim();
  return v ? { en: v, ar: v } : null;
}
// Saves a user-added exercise so it shows in the suggestions from now on.
function saveCustomExercise(en, ar, muscle) {
  const list = get(CUSTOM_KEY, []);
  if (!list.some(c => normQ(c.en) === normQ(en))) {
    list.push({ en, ar: ar || en, muscle });
    put(CUSTOM_KEY, list);
  }
}
// Shows a suggestion list under an input.
// handlers: onPick(item) for a library/custom item, onCustom(name) for "add as new exercise", getMuscle() for the muscle field.
function attachExerciseAutocomplete(input, handlers) {
  if (!input) return;
  // The list lives on <body> with fixed positioning, so no parent card can clip it or block its scroll.
  // Remove only this input's old list. (Removing every .ac-list broke the other fields on the same page.)
  if (input._acList) input._acList.remove();
  const list = document.createElement("div");
  input._acList = list;
  list.className = "ac-list";
  list.style.cssText = "position:fixed;z-index:500;background:var(--card);border:1px solid var(--border);border-radius:8px;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;display:none;box-shadow:0 8px 24px rgba(0,0,0,.35);";
  document.body.appendChild(list);
  let items = [];
  const hide = () => { list.style.display = "none"; };
  // Opens below the input when there is room, otherwise above it, and never off-screen.
  const place = () => {
    const r = input.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12, above = r.top - 12;
    list.style.left = r.left + "px";
    list.style.width = r.width + "px";
    if (below >= 160 || below >= above) {
      list.style.top = (r.bottom + 4) + "px"; list.style.bottom = "";
      list.style.maxHeight = Math.max(120, Math.min(360, below)) + "px";
    } else {
      list.style.top = ""; list.style.bottom = (window.innerHeight - r.top + 4) + "px";
      list.style.maxHeight = Math.max(120, Math.min(360, above)) + "px";
    }
  };
  const render = () => {
    const typed = input.value.trim();
    if (!typed) { hide(); return; }
    const res = searchLibrary(typed);
    items = res.items;
    const exactName = allItems().some(it => normQ(it.en) === normQ(typed) || normQ(it.ar) === normQ(typed));
    const addRow = !exactName && handlers.onCustom
      ? `<div class="ac-add" style="padding:12px;cursor:pointer;border-top:1px solid var(--border);color:var(--accent);font-weight:700;">+ ${tr(`أضف "${esc(typed)}" كتمرين جديد`, `Add "${esc(typed)}" as a new exercise`)}</div>`
      : "";
    const head = res.approx ? `<div class="sub" style="padding:8px 12px;">${tr("ما لقيناش الاسم ده بالظبط، أقرب الأسماء:", "No exact match. Closest names:")}</div>` : "";
    const rows = items.map((it, i) => {
      const perf = lastPerfForName(it.en);
      const perfTxt = perf ? `<div class="sub">${tr("آخر أداء", "Last")}: ${perf.sets.map(s => fmtSet(perf.ex, s.e)).join(" | ")} (${perf.date})</div>` : "";
      const meta = [L(it.muscle), it.equipment].filter(Boolean).join(" · ");
      return `<div class="ac-item" data-i="${i}" style="padding:10px 12px;cursor:pointer;border-top:1px solid var(--border);">
        <div style="font-weight:700;">${esc(L({ en: it.en, ar: it.ar }))}${it.custom ? ` <span class="sub">(${tr("أضفته", "added by you")})</span>` : ""}</div>
        <div class="sub">${esc(meta)}</div>${perfTxt}</div>`;
    }).join("");
    list.innerHTML = head + rows + addRow;
    place();
    list.style.display = "block";
  };
  input.addEventListener("input", render);
  input.addEventListener("focus", render);
  input.addEventListener("blur", () => setTimeout(hide, 400));
  window.addEventListener("scroll", () => { if (list.style.display === "block") place(); }, true);
  window.addEventListener("resize", () => { if (list.style.display === "block") place(); });
  // Pick on tap (pointer up without a drag). This runs on the first tap, even though the input loses focus on touch.
  let down = null;
  list.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY }; });
  list.addEventListener("pointerup", e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 10) return;   // it was a scroll, not a tap
    const add = e.target.closest(".ac-add");
    if (add) { hide(); handlers.onCustom(input.value.trim()); return; }
    const row = e.target.closest(".ac-item");
    if (!row) return;
    hide();
    handlers.onPick(items[+row.dataset.i]);
  });
}
// Sets a field and fires change, so the editor's own save handler runs.
function setAndSave(el, value) {
  if (!el) return;
  el.value = value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
// Add-exercise form inside a day.
function attachAddFormAutocomplete() {
  const nameEl = $("newName"), muscleEl = $("newMuscle"), nameArEl = $("newNameAr");
  if (!nameEl || !muscleEl) return;
  muscleEl.addEventListener("input", () => { delete muscleEl.dataset.en; delete muscleEl.dataset.ar; });
  attachExerciseAutocomplete(nameEl, {
    onPick: it => {
      nameEl.value = it.en;
      nameArEl.value = it.ar;
      muscleEl.value = L(it.muscle);
      muscleEl.dataset.en = it.muscle.en;
      muscleEl.dataset.ar = it.muscle.ar;
    },
    onCustom: typed => {
      const m = muscleFromEl(muscleEl);
      if (!m) { muscleEl.focus(); muscleEl.placeholder = tr("اكتب العضلة الأول", "Enter the muscle first"); return; }
      const ar = nameArEl.value.trim() || typed;
      saveCustomExercise(typed, ar, m);
      nameEl.value = typed;
      nameArEl.value = ar;
    },
    getMuscle: () => muscleFromEl(muscleEl)
  });
}
// Program editor: new-exercise rows and existing exercise rows.
function attachEditorAutocomplete() {
  document.querySelectorAll('[id^="nx-name-"]').forEach(nameEl => {
    const day = nameEl.id.replace("nx-name-", "");
    const muscleEl = $(`nx-muscle-${day}`), nameArEl = $(`nx-nameAr-${day}`);
    if (!muscleEl || !nameArEl) return;
    muscleEl.addEventListener("input", () => { delete muscleEl.dataset.en; delete muscleEl.dataset.ar; });
    attachExerciseAutocomplete(nameEl, {
      onPick: it => {
        nameEl.value = it.en;
        nameArEl.value = it.ar;
        muscleEl.value = L(it.muscle);
        muscleEl.dataset.en = it.muscle.en;
        muscleEl.dataset.ar = it.muscle.ar;
      },
      onCustom: typed => {
        const m = muscleFromEl(muscleEl);
        if (!m) { muscleEl.focus(); muscleEl.placeholder = tr("اكتب العضلة الأول", "Enter the muscle first"); return; }
        const ar = nameArEl.value.trim() || typed;
        saveCustomExercise(typed, ar, m);
        nameEl.value = typed;
        nameArEl.value = ar;
      },
      getMuscle: () => muscleFromEl(muscleEl)
    });
  });
  document.querySelectorAll('[data-ed="xname"]').forEach(nameEl => {
    const row = nameEl.closest(".card") || document;
    const arEl = row.querySelector('[data-ed="xnamear"]');
    const mEl = row.querySelector('[data-ed="xmuscle"]');
    const mArEl = row.querySelector('[data-ed="xmusclear"]');
    attachExerciseAutocomplete(nameEl, {
      onPick: it => {
        // Save the object directly: dispatching change events re-renders the editor
        // and the later fields would be written to detached DOM nodes (lost).
        const lib = loadLib();
        const p = lib.programs.find(x => x.id === editId);
        const d = p && p.days.find(x => x.id === nameEl.dataset.day);
        const ex = d && d.exercises.find(x => x.id === nameEl.dataset.ex);
        if (!ex) return;
        ex.name = { en: it.en, ar: it.ar };
        ex.muscle = { en: it.muscle.en, ar: it.muscle.ar };
        saveLib(lib);
        renderEditor();
      },
      onCustom: typed => {
        const m = mEl && mEl.value.trim() ? { en: mEl.value.trim(), ar: (mArEl && mArEl.value.trim()) || mEl.value.trim() } : null;
        if (!m) { if (mEl) mEl.focus(); return; }
        const ar = (arEl && arEl.value.trim()) || typed;
        saveCustomExercise(typed, ar, m);
        setAndSave(nameEl, typed);
        setAndSave(arEl, ar);
      },
      getMuscle: () => null
    });
  });
}

// ============ Settings: font size and theme ============
const UI_KEY = "wl-ui-v1";
const THEMES = {
  dark:  { ar: "داكن", en: "Dark",  meta: "#1e3a8a" },
  light: { ar: "فاتح", en: "Light", meta: "#f4f5f7" },
  navy:  { ar: "كحلي", en: "Navy",  meta: "#0a1128" },
  gedo:  { ar: "كوتش جدو", en: "Coach Gedo", meta: "#0a0a0a" },
  gold:  { ar: "ذهبي", en: "Gold", meta: "#fdf6ea" }
};
const getUI = () => get(UI_KEY, { scale: 1, theme: "dark", autoRest: false });
function applyUI() {
  const ui = getUI();
  document.documentElement.style.setProperty("--fs", ui.scale);
  document.documentElement.dataset.theme = THEMES[ui.theme] ? ui.theme : "dark";
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = THEMES[document.documentElement.dataset.theme].meta;
}
// True when every set of every exercise in this day is ticked (no rest needed after the last set).
function isDayFullyDone(data, date, dayId, day) {
  return day.exercises.every(ex =>
    ex.weights.every((w, si) => { const s = getEntry(data, date, dayId, day, ex.id, si); return s.done || s.skip; }));
}

function renderSettings() {
  const ui = getUI();
  const pct = Math.round(ui.scale * 100);
  const swatch = { dark: ["#000000", "#1e3a8a"], light: ["#f4f5f7", "#2563eb"], navy: ["#0a1128", "#3b82f6"], gedo: ["#070707", "#e11d1d"], gold: ["#fdf6ea", "#c8963e"] };
  const themeCards = Object.entries(THEMES).map(([k, t]) => {
    const [bg, ac] = swatch[k] || swatch.dark;
    return `<button class="theme-card ${ui.theme === k ? "on" : ""}" data-theme-set="${k}">
      <span class="swatch" style="background:${bg}"><i style="background:${ac}"></i></span>
      <span class="theme-name">${tr(t.ar, t.en)}</span>
    </button>`;
  }).join("");
  $("content").innerHTML = `<div class="section-title">${tr("الإعدادات", "Settings")}</div>

    <h2 class="sec-h">💾 ${tr("النسخ الاحتياطي", "Backup")}</h2>
    <div class="card"><div class="backup-warn">⚠️ ${tr("بياناتك متخزنة في المتصفح على الموبايل ده. مسح «بيانات الموقع» أو «سجل المتصفح» بيمسحها. خد نسخة قبل أي مسح.", "Your data is stored in this browser on this phone. Clearing «Site data» or «Browsing history» deletes it. Download a backup before any clearing.")}</div>
    <div class="actions"><button class="btn primary" data-backup-download>📦 ${tr("تحميل النسخة الآن", "Download backup now")}</button></div></div>
    <h2 class="sec-h">🔔 ${tr("الإشعارات والتنبيه", "Notifications & alerts")}</h2>
    <div class="card"><div class="sub">${("Notification" in window) ? (Notification.permission === "granted" ? tr("الإشعارات مفعّلة ✅. ملاحظة: التنبيه بيشتغل والتطبيق مفتوح أو على الشاشة.", "Notifications are on ✅. Note: the alert works while the app is open or on screen.") : tr("الإشعارات مش مفعّلة. فعّلها عشان تعرف لما فترة الراحة تخلص.", "Notifications are off. Turn them on so you know when the rest time is over.")) : tr("المتصفح ده مش بيدعم الإشعارات.", "This browser does not support notifications.")}</div>
    ${("Notification" in window) && Notification.permission !== "granted" ? `<div class="actions"><button class="btn" data-notif-enable>🔔 ${tr("فعّل الإشعارات", "Turn on notifications")}</button></div>` : ""}</div>
    <h2 class="sec-h">👤 ${tr("معلوماتي", "My info")}</h2>
    <div class="card"><div class="sub">${tr("اسمك وعمرك وإزاي نناديك وهدفك. الرسايل بتتكتب على حسبهم.", "Your name, age, how we call you and your goal. Messages are written around them.")}</div>
    <div class="actions"><button class="btn" data-profile-edit>✏️ ${tr("تعديل معلوماتي", "Edit my info")}</button></div></div>
    <h2 class="sec-h">⏱ ${tr("وقت الراحة", "Rest time")}</h2>
    <div class="card"><div class="sub">${tr("الوقت الافتراضي للراحة بين المجموعات، بيتطبق على التمارين اللي مش ليها وقت مخصص.", "The default rest between sets, used for exercises without their own rest time.")}</div>
    <label style="margin-top:8px;">${tr("بالدقايق", "In minutes")}<input id="setRestMin" type="number" min="0.5" max="60" step="0.5" value="${+(timerDefault / 60).toFixed(2)}"></label>
    <div class="actions"><button class="btn primary" data-rest-save>${tr("حفظ", "Save")}</button></div></div>
    <h2 class="sec-h">📲 ${tr("إزاي أثبّت التطبيق", "How to install the app")}</h2>
    <div class="card"><div class="sub">${tr("ثبّته على الشاشة الرئيسية عشان يفتح زي أي تطبيق.", "Install it on your home screen so it opens like any app.")}</div>
    <ul style="padding-inline-start:18px;line-height:1.8;margin-top:8px;">
      <li><b>${tr("أندرويد (Chrome)", "Android (Chrome)")}:</b> ${tr("افتح الرابط ← النقط الثلاثة ⋮ ← Install app أو Add to Home screen", "Open the link ← the three dots ⋮ ← Install app or Add to Home screen")}</li>
      <li><b>${tr("أندرويد (Samsung Internet)", "Android (Samsung Internet)")}:</b> ${tr("افتح الرابط ← القائمة ☰ ← Add page to ← Home screen", "Open the link ← the menu ☰ ← Add page to ← Home screen")}</li>
      <li><b>${tr("آيفون (Safari فقط)", "iPhone (Safari only)")}:</b> ${tr("افتح الرابط ← زر المشاركة ⬆️ ← Add to Home Screen ← Add", "Open the link ← the Share button ⬆️ ← Add to Home Screen ← Add")}</li>
      <li><b>${tr("كمبيوتر (Chrome / Edge)", "Computer (Chrome / Edge)")}:</b> ${tr("افتح الرابط ← أيقونة التثبيت ⊕ في شريط العنوان ← Install", "Open the link ← the install icon ⊕ in the address bar ← Install")}</li>
    </ul>
    <div class="backup-warn" style="border-color:rgba(96,165,250,.6);background:rgba(96,165,250,.1);">${tr("الآيفون لازم يتم من Safari، لأن Chrome على الآيفون مش بيدعم التثبيت. وعلى الآيفون الإشعارات بتشتغل بعد التثبيت على الشاشة الرئيسية، وده مهم عشان تنبيه الراحة.", "On iPhone, use Safari; Chrome on iPhone cannot install apps. On iPhone, notifications work only after installing to the home screen, which matters for the rest alert.")}</div>
    <div class="actions"><a class="btn" href="https://ahmedali1412.github.io/gedo-fit/" target="_blank" rel="noopener">🔗 ${tr("افتح الرابط", "Open the link")}</a></div></div>
    <h2 class="sec-h">📣 ${tr("شارك التطبيق", "Share the app")}</h2>
    <div class="card"><div class="sub">${tr("ابعت التطبيق لصاحبك عشان يجرّبه.", "Send the app to a friend to try.")}</div>
    <div class="actions"><button class="btn" data-share-app>📤 ${tr("شارك التطبيق", "Share the app")}</button></div></div>
    <h2 class="sec-h">🌐 ${tr("اللغة", "Language")}</h2>
    <div class="card"><div class="sub">${tr("اختار لغة التطبيق.", "Choose the app language.")}</div>
    <div class="actions"><button class="btn" data-lang-toggle>🌐 ${tr("English", "عربي")}</button></div></div>
    <h2 class="sec-h">🎨 ${tr("المظهر", "Appearance")}</h2>
    <div class="card"><div class="sub">${tr("اختار الثيم اللي يريحك", "Pick the theme you like")}</div>
      <div class="theme-grid">${themeCards}</div></div>

    <div class="card"><div class="prog-head"><strong>${tr("حجم الخط", "Font size")}</strong><span class="pct-pill">${pct}%</span></div>
      <div class="sub">${tr("ده بيأثر على كل التطبيق", "This affects the whole app")}</div>
      <div class="font-row">
        <button class="btn small" data-fs-step="-1">A−</button>
        <span class="font-sample" style="font-size:${(ui.scale * 1).toFixed(2)}em">${tr("نص تجريبي", "Sample text")}</span>
        <button class="btn small" data-fs-step="1">A+</button>
        <button class="btn small" data-fs-step="0">${tr("إعادة", "Reset")}</button>
      </div></div>

    <h2 class="sec-h">⏱️ ${tr("الراحة", "Rest")}</h2>
    <div class="opt-list">
      <button class="opt-card ${!ui.autoRest ? "on" : ""}" data-rest-mode="manual">
        <strong>${tr("يدوي", "Manual")}</strong><span class="sub">${tr("المؤقت بيبدأ لما تضغط ابدأ بنفسك", "The timer starts when you press Start")}</span></button>
      <button class="opt-card ${ui.autoRest ? "on" : ""}" data-rest-mode="auto">
        <strong>${tr("تلقائي", "Automatic")}</strong><span class="sub">${tr("المؤقت بيبدأ أول ما تعلّم أي مجموعة ✓", "The timer starts as soon as you tick a set ✓")}</span></button>
    </div>`;
}


// ============ One-time "what's new" message ============
const WHATS_NEW_VERSION = "v22";
// One combined message: what is new + how to use the app.
// Shown once per WHATS_NEW_VERSION; "Got it" is enabled only after the user reads to the end.
// The same content stays available any time from the side menu ("User guide").
function guideHtml() {
  const T = (ar, en) => tr(ar, en);
  const news = [
    [T("🧭 تنقل أسهل", "🧭 Easier navigation"), T("الإعدادات بقت في الشريط اللي تحت. زر → رجوع بيرجعك للصفحة اللي كنت فيها. زر الرجوع في الموبايل بيخرجك من التطبيق. تقدر ترتّب صفحات القائمة الجانبية زي ما تحب.", "Settings is now in the bottom bar. The → Back button returns you to the previous page. The phone Back button exits the app. You can reorder the side menu.")],
    [T("🏋️ التمرين", "🏋️ Workout"), T("عرض فقط بعد ما تخلص تمرين النهارده، ملاحظات تفكّرك بيها أو لا، ملاحظات مطوية، وتايمر بيرن لما ترجع للتطبيق.", "View-only after today's workout, notes with a remind switch, collapsible notes, and a timer that rings when you return.")],
    [T("⚙️ الإعدادات", "⚙️ Settings"), T("وقت الراحة الافتراضي، الإشعارات، اللغة، النسخ الاحتياطي، إزاي تثبّت التطبيق، وشارك التطبيق.", "Default rest time, notifications, language, backup, how to install, and share the app.")]
  ];
  const sec = (title, items) => `<div class="sub" style="margin:14px 0 4px;"><b>${title}</b></div>
    <ul style="padding-inline-start:18px;line-height:1.7;">${items.map(([t, b]) => `<li style="margin-bottom:8px;"><b>${esc(t)}</b><br><span class="sub">${esc(b)}</span></li>`).join("")}</ul>`;
  const guide = [
    [T("🏠 الرئيسية", "🏠 Home"), [
      [T("التمرين الجاي", "Next workout"), T("اسم اليوم اللي عليه الدور وزرار ابدأ التمرين.", "The next day in your program and the Start button.")],
      [T("الدوائر", "Rings"), T("نسبة إنجازك في الدورة، وعدد الأيام اللي اتمرنت فيها آخر 7 أيام.", "Your cycle progress, and days trained in the last 7 days.")],
      [T("أسبوعك والتقويم", "Your week & calendar"), T("ملخص آخر 7 أيام مقارنة بالأسبوع اللي قبله، وتقويم شهري بأيام تدريبك. اضغط على يوم متدرب يفتح جلسته.", "Last 7 days against the week before, and a monthly calendar. Tap a training day to open its session.")],
      [T("رحلتك", "Your journey"), T("أيام تدريبك وجلساتك وأكتر عضلة اتدربت وأحسن شهر في الانتظام.", "Your training days, sessions, most trained muscle and most consistent month.")],
      [T("تطور أداء التمارين", "Exercise progress"), T("اختار أي تمرين وشوف أعلى وزن في كل جلسة والفرق من أول جلسة لآخر جلسة.", "Pick any exercise to see the top weight per session and the change from first to latest.")]
    ]],
    [T("🏋️ التمرين", "🏋️ Workout"), [
      [T("ابدأ التمرين الأول", "Press Start first"), T("قبل ما تسجل النهارده اضغط ابدأ التمرين واختار اليوم اللي هتتمرن فيه. الوقت بيتحسب من ابدأ لحد احفظ.", "Before logging today, press Start and choose your day. Time is measured from Start to Save.")],
      [T("نفس اللي فات", "Same as last time"), T("بيملّي المجموعات بأوزان وتكرارات آخر جلسة محفوظة لنفس التمرين.", "Fills the sets with last saved session's weights and reps.")],
      [T("الكيلو والباوند", "kg & lb"), T("زرار kg ⇄ جنب الوزن. الرقم بيتحول معاك، وفي السجل بتشوف الوزنين.", "The kg ⇄ button converts the number; History shows both.")],
      [T("رسايل التشجيع", "Encouragement"), T("10 تكرارات أو أكتر تظهر «زود وزن»، وزيادة في الوزن تظهر «ممتاز». الكلام بيتكتب بالاسم والهدف اللي اخترتهم.", "10+ reps show «Increase the weight»; a heavier set shows «Great». Messages use your name and goal.")],
      [T("ملاحظات", "Notes"), T("اكتب ملاحظة على التمرين، ومفتاح «افتكرني بيها» يحدد لو تظهر في الجلسة الجاية أو تفضل في السجل بس.", "Write a note per exercise; the «Remind me» switch decides if it shows next time or stays in History.")],
      [T("عرض فقط", "View only"), T("بعد ما تخلص تمرين النهارده، تقدر تشوف أي يوم بتمارينه من غير تعديل. زرار «اسمح بالتعديل» موجود لو احتجت.", "After today's workout, you can view any day without changing it. Use «Allow editing» if needed.")],
      [T("المؤقت", "Timer"), T("زرار عايم تقدر تسحبه لأي مكان، وبيرن ويهتز لما الراحة تخلص. لو رجعت للتطبيق بعد ما الوقت خلص بيرن فوراً.", "A floating button you can drag anywhere; it rings and vibrates when rest ends. Returning after it ended rings immediately.")]
    ]],
    [T("📋 السجل", "📋 History"), [
      [T("الجلسات", "Sessions"), T("كل جلسة بتاريخها واسم اليوم ومدتها وتمارينها ومجموعاتها.", "Each session with date, day name, duration, exercises and sets.")],
      [T("تعديل", "Editing"), T("تقدر تعدّل جلسة، وتعدّل المدة بزرار ✏️ (وبيطلب تأكيد لو المدة متسجلة).", "Edit a session; change the duration with ✏️ (confirmation needed if already recorded).")],
      [T("مسح يوم", "Deleting a day"), T("اضغط «مسح اليوم» مرتين للتأكيد. الضغطة الأولى ما بتمسحش حاجة.", "Tap «Delete day» twice to confirm. The first tap deletes nothing.")]
    ]],
    [T("📏 القياسات", "📏 Measurements"), [
      [T("سجّل قياساتك", "Log measurements"), T("طولك ووزنك بتاريخ القياس، والتطبيق بيحسب BMI ويوضح تصنيفك ورسم تغيّر وزنك.", "Height and weight with date. The app computes BMI, shows your category and a weight chart.")],
      [T("تذكير", "Reminder"), T("لو فاتك وقت من آخر قياس، التطبيق هيفكّرك.", "If it has been a while since your last measurement, the app reminds you.")]
    ]],
    [T("🏅 الإنجازات", "🏅 Achievements"), [
      [T("إزاي تتفتح", "How to unlock"), T("أول تمرين، 10 و25 تمرين، 100 و500 مجموعة، أول رقم قياسي، و4 أسابيع متتالية.", "First workout, 10 and 25 workouts, 100 and 500 sets, first PR, and a 4-week streak.")],
      [T("دايمة", "Permanent"), T("الإنجاز بيفضل مفتوح بتاريخ وصوله حتى لو حذفت جلسة.", "Once unlocked, it stays with its date even if you delete a session.")]
    ]],
    [T("⚙️ الإعدادات", "⚙️ Settings"), [
      [T("وقت الراحة الافتراضي", "Default rest"), T("حدده مرة واحدة ويتطبق على التمارين اللي مش ليها وقت خاص.", "Set it once; it applies to exercises without their own rest time.")],
      [T("الإشعارات", "Notifications"), T("فعّلها عشان تعرف لما الراحة تخلص. ملاحظة: التنبيه بيشتغل والتطبيق مفتوح أو على الشاشة.", "Turn them on to know when rest ends. Note: the alert works while the app is open or on screen.")],
      [T("معلوماتي", "My info"), T("اسمك وعمرك وإزاي نناديك وهدفك. تقدر تعدّلهم في أي وقت.", "Your name, age, how we call you, and your goal. Edit any time.")],
      [T("اللغة والمظهر", "Language & appearance"), T("عربي أو English، و5 ثيمات، وحجم الخط.", "Arabic or English, 5 themes, and font size.")]
    ]],
    [T("💾 النسخ الاحتياطي والأمان", "💾 Backup & safety"), [
      [T("بياناتك على موبايلك بس", "Your data is on your phone only"), T("مفيش حساب ولا سيرفر. عشان كده خد نسخة احتياطية كل أسبوع.", "No account or server. So back up every week.")],
      [T("تحميل النسخة", "Download backup"), T("من السجل أو الإعدادات: «تحميل النسخة». بتتحمل ملف فيه كل بياناتك.", "From History or Settings: «Download backup». You get a file with all your data.")],
      [T("استعادة", "Restore"), T("من السجل: «استعادة من ملف». تحذير: الاستعادة بتستبدل البيانات الحالية.", "From History: «Restore from a file». Warning: restoring replaces current data.")],
      [T("⚠️ مسح المتصفح", "⚠️ Clearing the browser"), T("مسح «بيانات الموقع» أو «سجل المتصفح» بيمسح بيانات التطبيق. خد نسخة الأول.", "Clearing «Site data» or «Browsing history» deletes app data. Back up first.")]
    ]],
    [T("📲 التثبيت والمشاركة", "📲 Install & share"), [
      [T("تثبيت", "Install"), T("أندرويد Chrome: النقط ⋮ ← Install app. آيفون: من Safari فقط ← زر المشاركة ⬆️ ← Add to Home Screen.", "Android Chrome: ⋮ ← Install app. iPhone: Safari only ← Share ⬆️ ← Add to Home Screen.")],
      [T("شارك التطبيق", "Share the app"), T("زرار في الإعدادات يبعت الرابط وخطوات التثبيت لصاحبك.", "A button in Settings sends the link and install steps to a friend.")]
    ]]
  ];
  const contact = `<div class="sub" style="margin:16px 0 4px;"><b>${T("📖 الشرح الكامل", "📖 Full guide")}</b></div>
    <p class="sub">${T("الشرح المفصّل كله موجود على GitHub.", "The full detailed guide is on GitHub.")}</p>
    <div class="actions" style="margin-top:6px;"><a class="btn small" href="https://github.com/Ahmedali1412/gedo-fit#readme" target="_blank" rel="noopener">📖 ${T("الشرح الكامل", "Full guide")}</a></div>
    <div class="sub" style="margin:14px 0 4px;"><b>${T("💬 تواصل معايا", "💬 Contact us")}</b></div>
    <p class="sub">${T("عايز تضيف حاجة أو تعدّل في التطبيق؟ كلمني.", "Want to add or change something in the app? Get in touch.")}</p>
    <div class="actions" style="margin-top:6px;"><a class="btn small" href="https://wa.me/201069530726" target="_blank" rel="noopener">💬 WhatsApp</a> <a class="btn small" href="tel:+201069530726">📞 ${T("اتصال", "Call")}</a></div>`;
  return `<h2>${T("🆕 جديد في GEDO FIT", "🆕 What's new in GEDO FIT")}</h2>
    <div class="sub" style="margin:6px 0 2px;"><b>${T("إيه الجديد", "What is new")}</b></div>
    <ul style="padding-inline-start:18px;line-height:1.7;">${news.map(([t, b]) => `<li style="margin-bottom:8px;"><b>${esc(t)}</b><br><span class="sub">${esc(b)}</span></li>`).join("")}</ul>
    <h3 style="margin:18px 0 0;">${T("📘 دليل الاستخدام", "📘 User guide")}</h3>
    ${guide.map(([t, items]) => sec(esc(t), items)).join("")}
    ${contact}`;
}
function showGuide(mandatory, onDone) {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:200;";
  box.dataset.overlay = "1"; if (mandatory) box.dataset.mandatory = "1";
  box.innerHTML = `<div class="card" id="guideCard" style="max-width:440px;width:100%;margin:0;max-height:85vh;overflow:auto;">
    ${guideHtml()}
    <div class="actions" style="position:sticky;bottom:0;background:var(--card);padding-top:8px;">
      ${mandatory ? `<div class="sub" id="guideHint" style="margin-bottom:6px;">${tr("اقرا لحد الآخر عشان تكمل.", "Read to the end to continue.")}</div>` : ""}
      <button class="btn primary" id="guideOk" ${mandatory ? "disabled" : ""}>${tr("تمام", "Got it")}</button>
    </div>
  </div>`;
  document.body.appendChild(box);
  const card = box.querySelector("#guideCard"), ok = box.querySelector("#guideOk");
  ok.addEventListener("click", () => { box.remove(); if (onDone) onDone(); });
  if (mandatory) {
    const unlock = () => {
      if (card.scrollTop + card.clientHeight >= card.scrollHeight - 12) {
        ok.disabled = false;
        const h = box.querySelector("#guideHint"); if (h) h.remove();
      }
    };
    card.addEventListener("scroll", unlock);
    unlock(); // short content: already at the end
  }
}
// Asks once for name, age, how to be called and goal. Skipping keeps the message away; Settings can change it any time.
function showProfileIfNeeded(done) {
  const p = profileOf();
  if (p.name || p.skipped) { if (done) done(); return; }
  showProfileForm(true, done);
}
function showProfileForm(first, done) {
  const p = profileOf();
  let call = p.call || "champ", goal = p.goal || "muscle";
  const callOpts = [["name", tr("باسمي", "By my name")], ["champ", tr("يا بطل", "Champ")], ["captain", tr("يا كابتن", "Captain")], ["legend", tr("يا أسطورة", "Legend")]];
  const goalOpts = [["muscle", tr("زيادة عضلة", "Build muscle")], ["fat", tr("خسارة وزن", "Lose weight")], ["fit", tr("لياقة عامة", "General fitness")]];
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:210;";
  box.dataset.overlay = "1"; if (first) box.dataset.mandatory = "1";
  box.innerHTML = `<div class="card" style="max-width:440px;width:100%;margin:0;max-height:88vh;overflow:auto;">
    <h2>${first ? tr("أهلاً بيك في GEDO FIT 👋", "Welcome to GEDO FIT 👋") : tr("معلوماتي", "My info")}</h2>
    <p class="sub">${tr("عشان الرسايل تكلمك بشكل مخصص. تقدر تعدّل أي حاجة من الإعدادات.", "So the messages speak to you personally. You can change this any time in Settings.")}</p>
    <label>${tr("اسمك", "Your name")}<input id="pfName" type="text" maxlength="20" value="${esc(p.name || "")}"></label>
    <label style="margin-top:8px;">${tr("عمرك", "Your age")}<input id="pfAge" type="number" min="10" max="99" value="${p.age || ""}"></label>
    <div class="sub" style="margin-top:12px;">${tr("إزاي تحب نناديك؟", "How should we call you?")}</div>
    <div class="actions" id="pfCall">${callOpts.map(([k, l]) => `<button type="button" class="btn small${call === k ? " primary" : ""}" data-pf-call="${k}">${l}</button>`).join(" ")}</div>
    <div class="sub" style="margin-top:12px;">${tr("هدفك إيه؟", "What is your goal?")}</div>
    <div class="actions" id="pfGoal">${goalOpts.map(([k, l]) => `<button type="button" class="btn small${goal === k ? " primary" : ""}" data-pf-goal="${k}">${l}</button>`).join(" ")}</div>
    <div class="actions" style="margin-top:14px;">
      <button type="button" class="btn primary" id="pfSave">${tr("حفظ", "Save")}</button>
      ${first ? `<button type="button" class="btn small" id="pfSkip">${tr("تخطي", "Skip")}</button>` : `<button type="button" class="btn small" id="pfClose">${tr("إلغاء", "Cancel")}</button>`}
    </div></div>`;
  document.body.appendChild(box);
  const mark = (attr, val) => box.querySelectorAll(`[${attr}]`).forEach(b => b.classList.toggle("primary", b.getAttribute(attr) === val));
  const close = () => { box.remove(); if (done) done(); };
  box.addEventListener("click", e => {
    const c = e.target.closest("[data-pf-call]"), g = e.target.closest("[data-pf-goal]");
    if (c) { call = c.dataset.pfCall; mark("data-pf-call", call); return; }
    if (g) { goal = g.dataset.pfGoal; mark("data-pf-goal", goal); return; }
    if (e.target.closest("#pfSave")) {
      const name = box.querySelector("#pfName").value.trim();
      const age = Math.round(Number(box.querySelector("#pfAge").value));
      put(PROFILE_KEY, { name, age: age >= 10 && age <= 99 ? age : "", call, goal, skipped: false });
      refreshAll(); close(); return;
    }
    if (e.target.closest("#pfSkip")) { put(PROFILE_KEY, { ...profileOf(), skipped: true }); close(); return; }
    if (e.target.closest("#pfClose")) { box.remove(); return; }
  });
}
// Shows the message once per WHATS_NEW_VERSION. Users who already saw the old 7-day version count as seen.
function showWhatsNew() {
  const done = get("wl-whatsnew-done", {});
  if (done[WHATS_NEW_VERSION]) return;
  const legacy = get("wl-whatsnew-first", {});
  if (legacy[WHATS_NEW_VERSION]) { done[WHATS_NEW_VERSION] = Date.now(); put("wl-whatsnew-done", done); return; }
  showGuide(true, () => {
    const d = get("wl-whatsnew-done", {});
    d[WHATS_NEW_VERSION] = Date.now();
    put("wl-whatsnew-done", d);
  });
}

// ============ Drawer ============
let drawerOpen = false;
function setDrawer(open) {
  drawerOpen = open;
  $("drawer").classList.toggle("open", open);
  $("overlay").classList.toggle("open", open);
}
$("menuBtn").addEventListener("click", () => setDrawer(!drawerOpen));
$("overlay").addEventListener("click", () => setDrawer(false));
$("langBtn").addEventListener("click", () => {
  lang = lang === "ar" ? "en" : "ar";
  localStorage.setItem("workout-lang", lang);
  refreshAll();
});
let touchX = null, touchY = null;
document.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
document.addEventListener("touchend", e => {
  if (touchX === null) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchX, dy = t.clientY - touchY, startX = touchX;
  touchX = null;
  if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx)) return;
  const rtl = lang === "ar";
  const inward = rtl ? -dx : dx;
  if (!drawerOpen) {
    const fromEdge = rtl ? startX > window.innerWidth - 40 : startX < 40;
    if (fromEdge && inward > 0) setDrawer(true);
  } else if (inward < 0) setDrawer(false);
}, { passive: true });

// ============ Events ============
$("dateInput").value = todayKey();
$("dateInput").addEventListener("change", () => { view = "day"; refreshAll(); });
$("histBtn").addEventListener("click", () => go("history"));

$("daytabs").addEventListener("click", e => {
  const b = e.target.closest("[data-day]");
  if (!b) return;
  curDay = b.dataset.day;
  go("day");
});

// Workout time editing: explicit ✏️ button. Changing an already recorded time needs confirmation.
function applyDuration(date, dayId, v) {
  const ok = v >= 1 && v <= MAX_SESSION_MIN;
  const all = get("workout-durations-v1", {});
  const old = (all[date] || {})[dayId];
  if (old && typeof old.total === "number" && old.total !== (ok ? v : null)) {
    const msg = tr(`المدة المسجلة ${old.total} دقيقة هتتغير لـ ${ok ? v : "غير مسجلة"}. متأكد؟`, `Recorded time ${old.total} min will change to ${ok ? v : "not recorded"}. Are you sure?`);
    if (!window.confirm(msg)) return false;
  }
  (all[date] ||= {})[dayId] = { total: ok ? v : null, ex: ((all[date] || {})[dayId] || {}).ex || {} };
  put("workout-durations-v1", all);
  showToast(ok ? tr("اتحفظت المدة", "Duration saved") : tr("المدة لازم تكون من 1 لـ 180 دقيقة", "Duration must be 1 to 180 min"));
  return true;
}
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest && t.closest("[data-open-guide]")) { setDrawer(false); showGuide(false); return; }
  if (t.closest && t.closest("[data-profile-edit]")) { showProfileForm(false, null); return; }
  if (t.closest && t.closest("[data-notif-enable]")) { Notification.requestPermission().then(() => refreshAll()); return; }
  if (t.closest && t.closest("[data-lang-toggle]")) { $("langBtn").click(); return; }
  if (t.closest && t.closest("[data-rest-save]")) {
    const m = Number(document.getElementById("setRestMin").value);
    if (m >= 0.5 && m <= 60) { setTimerDefault(Math.round(m * 60)); showToast(tr("اتحفظ وقت الراحة", "Rest time saved")); }
    else showToast(tr("الوقت لازم يكون من نص دقيقة لـ 60 دقيقة", "Rest must be 0.5 to 60 min"));
    return;
  }
  if (t.closest && t.closest("[data-share-app]")) {
    // The message a friend receives on WhatsApp: what the app is, the link, and how to install it.
    const shareText = tr(
      "جرّب GEDO FIT لتسجيل تمرينك ومتابعة تقدّمك 💪\n\nافتح الرابط، وبعدين ثبّته على الشاشة الرئيسية:\n• أندرويد (Chrome): النقط ⋮ ← Install app أو Add to Home screen\n• آيفون (Safari): زر المشاركة ⬆️ ← Add to Home Screen\n• كمبيوتر: أيقونة ⊕ في شريط العنوان ← Install",
      "Try GEDO FIT to log your workouts and track progress 💪\n\nOpen the link, then install it on your home screen:\n• Android (Chrome): the dots ⋮ ← Install app or Add to Home screen\n• iPhone (Safari): Share ⬆️ ← Add to Home Screen\n• Computer: the ⊕ icon in the address bar ← Install"
    );
    const data = { title: "GEDO FIT", text: shareText, url: "https://ahmedali1412.github.io/gedo-fit/" };
    if (navigator.share) navigator.share(data).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(() => showToast(tr("اتنسخ الرابط", "Link copied")));
    return;
  }
  if (t.closest && t.closest("[data-dr-edit]")) { drawerEdit = !drawerEdit; renderDrawer(); return; }
  const mv = t.closest && (t.closest("[data-dr-up]") || t.closest("[data-dr-down]"));
  if (mv) {
    const id = mv.dataset.drUp || mv.dataset.drDown, up = !!mv.dataset.drUp;
    const cur = [...document.querySelectorAll("#drawerItems [data-dr-up]")].map(b => b.dataset.drUp);
    const i = cur.indexOf(id), j = up ? i - 1 : i + 1;
    if (i >= 0 && j >= 0 && j < cur.length) { [cur[i], cur[j]] = [cur[j], cur[i]]; put("wl-drawer-order-v1", cur); }
    renderDrawer(); return;
  }
  if (t.closest && t.closest("[data-preview-day]")) { previewKey = `${todayKey()}|${curDay}`; renderDay(); return; }
  if (t.closest && t.closest("[data-start-here]")) { previewKey = null; markWorkoutStart(todayKey(), curDay); renderDay(); return; }
  const gd = t.closest && t.closest("[data-gate-day]");
  if (gd) { curDay = gd.dataset.gateDay; go("day"); return; }
  const cn = t.closest && t.closest("[data-cal-nav]");
  if (cn) { const cur = get("wl-cal-month", "") || todayKey().slice(0, 7); put("wl-cal-month", shiftMonth(cur, +cn.dataset.calNav)); renderDashboard(); return; }
  const cd = t.closest && t.closest("[data-cal-date]");
  if (cd) {
    const date = cd.dataset.calDate;
    const dayId = Object.keys(savedAll()[date] || {}).find(k => savedAll()[date][k]);
    put("wl-hist-focus", { date, dayId });
    go("history");
    setTimeout(() => {
      const el = document.querySelector("details.session[data-focus]");
      if (el) { el.open = true; if (el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" }); }
      put("wl-hist-focus", null);
    }, 150);
    return;
  }
  const ut = t.closest && t.closest("[data-unit-toggle]");
  if (ut) {
    const date = $("dateInput").value;
    if (isSaved(date, curDay) || date > todayKey()) return;
    const data = logAll();
    const day = activeProg()?.days.find(d => d.id === curDay);
    const e = getEntry(data, date, curDay, day, ut.dataset.ex, +ut.dataset.si);
    // Switching unit converts the number in the box (whole pounds, or 0.5 kg steps), so the box always shows the value in the unit it is labelled with.
    const from = unitOf(e), to = from === "lb" ? "kg" : "lb";
    const v = Number(e.weight) || 0;
    const conv = to === "lb" ? Math.round(v / LB_TO_KG) : Math.round((v * LB_TO_KG) * 2) / 2;
    if (v) e.weight = String(conv);
    e.u = to;
    put(UNIT_KEY, e.u);   // the last choice becomes the default for the next sets
    logPut(data);
    refreshAll();
    return;
  }
  const ed = t.closest && t.closest("[data-dur-edit]");
  if (ed) {
    const [date, dayId] = ed.dataset.durEdit.split("|");
    const cur = ((get("workout-durations-v1", {})[date] || {})[dayId] || {}).total;
    ed.closest(".dur-row").innerHTML = `<input type="number" min="1" max="180" class="cardio-field" value="${cur ?? ""}" data-dur-input>
      <button class="btn small" data-dur-save="${esc(date)}|${esc(dayId)}">✅ ${tr("حفظ", "Save")}</button>
      <button class="btn small" data-dur-cancel>${tr("إلغاء", "Cancel")}</button>`;
    return;
  }
  const sv = t.closest && t.closest("[data-dur-save]");
  if (sv) {
    const [date, dayId] = sv.dataset.durSave.split("|");
    const inp = sv.closest(".dur-row").querySelector("[data-dur-input]");
    applyDuration(date, dayId, Math.round(Number(inp.value)));
    renderHistory();
    return;
  }
  if (t.closest && t.closest("[data-dur-cancel]")) renderHistory();
});
// Note box grows while you type, so every line you write stays visible.
$("content").addEventListener("input", e => {
  const el = e.target;
  if (el.dataset && el.dataset.exnote) { el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 180) + "px"; }
});
$("bottomNav").addEventListener("click", e => {
  const b = e.target.closest("[data-nav]");
  if (!b) return;
  if (b.dataset.nav === "__back") goBack(); else go(b.dataset.nav);
});
$("drawerItems").addEventListener("click", e => {
  if (e.target.closest("[data-lang-toggle]")) { $("langBtn").click(); return; }
  const b = e.target.closest("[data-nav]");
  if (!b) return;
  setDrawer(false);
  go(b.dataset.nav);
});

// Set fields: weight and reps save as you type.
$("content").addEventListener("input", e => {
  const el = e.target;
  if (!el.dataset.field || el.dataset.time) return;
  const date = $("dateInput").value;
  const prog = activeProg();
  if (!prog || date > todayKey()) return;
  const day = prog.days.find(d => d.id === curDay);
  if (isSaved(date, curDay)) return;
  const data = logAll();
  const entry = getEntry(data, date, curDay, day, el.dataset.ex, +el.dataset.si);
  entry[el.dataset.field] = el.value;
  if (el.dataset.field === "weight") entry.u = entry.u || curUnit();
  logPut(data);
  renderBanner();
});

$("content").addEventListener("input", e => {
  if (e.target.id === "mH" || e.target.id === "mW") updateBmi();
});

// Program editor: field changes save right away.
$("content").addEventListener("change", e => {
  const el = e.target;
  if (el.id === "dashExerciseSelect") { put("wl-analytics-exercise-v1", el.value); renderDashboard(); return; }
  if (el.id === "restoreFile") { handleRestoreFile(el); return; }
  if (el.dataset.exremember) {
    const date = $("dateInput").value, all = exNoRemindAll();
    const dd = ((all[date] ||= {})[curDay] ||= {});
    if (el.checked) delete dd[el.dataset.exremember]; else dd[el.dataset.exremember] = true;
    put("wl-exnote-noremind-v1", all);
    showToast(el.checked ? tr("هتفتكر بيها في الجاية", "It will be shown next time") : tr("هتتحفظ في السجل بس", "Kept in History only"));
    return;
  }
  if (el.dataset.exnote) {
    el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 180) + "px";
    const all = exNotesAll(), date = $("dateInput").value;
    ((all[date] ||= {})[curDay] ||= {})[el.dataset.exnote] = el.value;
    put("wl-exnotes-v1", all);
    return;
  }
  if (el.id === "sessNote") {
    const notes = get("wl-notes-v1", {});
    (notes[$("dateInput").value] ||= {})[curDay] = el.value;
    put("wl-notes-v1", notes);
    return;
  }
  if (el.dataset.time) {
    const date = $("dateInput").value, prog = activeProg();
    if (!prog || isSaved(date, curDay) || date > todayKey()) return;
    const day = prog.days.find(d => d.id === curDay);
    const data = logAll();
    const entry = getEntry(data, date, curDay, day, el.dataset.ex, +el.dataset.si);
    entry.reps = Math.min(Math.max(parseDuration(el.value), 0), 600);
    logPut(data);
    el.value = entry.reps ? fmtMMSS(entry.reps) : "";
    return;
  }
  const ed = el.dataset.ed;
  if (!ed) return;
  const lib = loadLib();
  const prog = lib.programs.find(p => p.id === editId);
  if (!prog) return;
  const msg = m => { const x = $("editMsg"); if (x) x.textContent = m; };
  if (ed === "pname") {
    prog.name = el.value.trim() || prog.name;
  } else if (ed === "startday") {
    prog.startDayId = el.value;
  } else if (ed === "dname") {
    const d = prog.days.find(x => x.id === el.dataset.day);
    if (d) d.name = el.value.trim() || d.name;
  } else {
    const d = prog.days.find(x => x.id === el.dataset.day);
    const ex = d && d.exercises.find(x => x.id === el.dataset.ex);
    if (!ex) return;
    if (ed === "xname" || ed === "xnamear") {
      const cur = typeof ex.name === "string" ? { en: ex.name, ar: "" } : ex.name;
      const val = el.value.trim();
      if (ed === "xname") {
        if (!val) { el.value = cur.en; msg(tr("اسم التمرين مطلوب", "Exercise name is required")); return; }
        cur.en = val;
      } else {
        cur.ar = val;
      }
      ex.name = { en: cur.en, ar: cur.ar || cur.en };
    } else if (ed === "xmuscle" || ed === "xmusclear") {
      const cur = typeof ex.muscle === "string" ? { en: ex.muscle, ar: "" } : (ex.muscle || { en: "", ar: "" });
      const val = el.value.trim();
      if (ed === "xmuscle") cur.en = val; else cur.ar = val;
      ex.muscle = { en: cur.en, ar: cur.ar || cur.en };
    } else if (ed === "xdescen" || ed === "xdescar") {
      const cur = ex.desc || { en: "", ar: "" };
      if (ed === "xdescen") cur.en = el.value.trim(); else cur.ar = el.value.trim();
      ex.desc = cur;
    } else if (ed === "xrest") {
      const n = parseInt(el.value, 10);
      ex.rest = n > 0 ? Math.min(n, 600) : undefined;
    } else if (ed === "xunit") {
      ex.unit = el.value === "sec" ? "sec" : undefined;
    } else if (ed === "xw") {
      const w = parseWeights(el.value);
      if (!w) { el.value = ex.weights.join(", "); msg(tr("الأوزان: من 1 لـ 10 مجموعات، كل واحدة من 0 لـ 500", "Weights: 1 to 10 sets, each from 0 to 500")); return; }
      ex.weights = w;
    }
  }
  saveLib(lib);
  renderEditor();
});

document.addEventListener("click", e => {
  const q = s => e.target.closest(s);
  let b;

  if ((b = q("[data-go]"))) { go(b.dataset.go); return; }
  if (q("[data-restore-confirm]")) {
    if (!pendingRestore) return;
    const before = {};
    BACKUP_KEYS.forEach(k => { before[k] = localStorage.getItem(k); });
    try {
      BACKUP_KEYS.forEach(k => localStorage.removeItem(k));
      BACKUP_KEYS.forEach(k => { if (typeof pendingRestore.data[k] === "string") localStorage.setItem(k, pendingRestore.data[k]); });
    } catch (err) {
      // Roll back so a failed restore does not leave half of the old and half of the new data.
      BACKUP_KEYS.forEach(k => { try { if (before[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, before[k]); } catch (e) {} });
      showToast(tr("ما قدرتش أستعيد النسخة، المساحة ممكن تكون ممتلئة. البيانات زي ما هي.", "Restore failed, storage may be full. Your data is unchanged."));
      return;
    }
    location.reload();
    return;
  }
  if ((b = q("[data-edit-day]"))) {
    const [date, dayId] = b.dataset.editDay.split("|");
    const prog = activeProg();
    if (!prog || !prog.days.some(d => d.id === dayId)) { showToast(tr("البرنامج ده مش نشط. فعّله الأول عشان تعدّله.", "This program is not active. Activate it first to edit.")); return; }
    if (!confirmTap(`edit|${date}|${dayId}`)) { b.textContent = tr("اضغط تاني للتأكيد", "Tap again to confirm"); return; }
    setSaved(date, dayId, false);
    $("dateInput").value = date;
    curDay = dayId;
    go("day");
    return;
  }
  if (q("[data-share]")) { shareCycleImage(); return; }
  if ((b = q("[data-hfilter]"))) { historyFilter = b.dataset.hfilter; renderHistory(); return; }
  if (q("[data-start]")) {
    const prog = activeProg();
    if (prog) curDay = nextDayFor(prog).id;
    previewKey = null;
    markWorkoutStart(todayKey(), curDay);
    go("day");
    return;
  }
  if ((b = q("[data-fs-step]"))) {
    const ui = getUI(), d = Number(b.dataset.fsStep);
    ui.scale = d === 0 ? 1 : Math.min(2, Math.max(0.4, +(ui.scale + d * 0.1).toFixed(2)));
    put(UI_KEY, ui); applyUI(); renderSettings(); return;
  }
  if ((b = q("[data-rest-mode]"))) {
    const ui = getUI();
    ui.autoRest = b.dataset.restMode === "auto";
    put(UI_KEY, ui); renderSettings(); return;
  }
  if ((b = q("[data-theme-set]"))) {
    const ui = getUI();
    ui.theme = b.dataset.themeSet;
    put(UI_KEY, ui); applyUI(); renderSettings(); return;
  }

  if (q("[data-msave]")) {
    const date = $("mDate").value, h = parseFloat($("mH").value), w = parseFloat($("mW").value);
    const msg = m => { $("mMsg").textContent = m; };
    if (!date || !(h >= 50 && h <= 250) || !(w >= 20 && w <= 400)) { msg(tr("الطول من 50 لـ 250 سم، والوزن من 20 لـ 400 كجم", "Height 50-250 cm, weight 20-400 kg")); return; }
    if (date > todayKey()) { msg(tr("متقدرش تسجل قياس في المستقبل", "You can't record a future measurement")); return; }
    const list = loadMeasures().filter(m => m.date !== date);   // one measurement per date
    list.push({ id: rid("m"), date, height: h, weight: w, bmi: bmiOf(w, h) });
    list.sort((a, b) => b.date.localeCompare(a.date));
    put("wl-measures-v1", list);
    renderMeasures();
    $("mMsg").textContent = tr("تم الحفظ ✅", "Saved ✅");
    return;
  }
  if ((b = q("[data-mdel]"))) {
    const id = b.dataset.mdel;
    if (!confirmTap(`mdel|${id}`)) { renderMeasures(); return; }
    put("wl-measures-v1", loadMeasures().filter(m => m.id !== id));
    renderMeasures();
    return;
  }

  if ((b = q("[data-move]"))) {
    const lib = loadLib();
    const prog = lib.programs.find(p => p.id === lib.activeId);
    const day = prog && prog.days.find(d => d.id === curDay);
    const i = day ? day.exercises.findIndex(e => e.id === b.dataset.move) : -1;
    const j = i + Number(b.dataset.dir);
    if (i >= 0 && j >= 0 && j < day.exercises.length) {
      [day.exercises[i], day.exercises[j]] = [day.exercises[j], day.exercises[i]];
      saveLib(lib);
      refreshAll();
    }
    return;
  }

  if (q("[data-backup-download]")) {
    const md = buildBackupMarkdown();
    const filename = "gedo-fit-backup-" + todayKey() + ".md";
    const show = m => { const el = $("downloadMsg"); if (el) el.textContent = m; };
    const fallback = () => { backupOpen = true; renderHistory(); $("downloadMsg").textContent = tr("التحميل مش متاح هنا. انسخ النص اللي تحت واحفظه في ملف .md.", "Download is not available here. Copy the text below into a .md file."); };
    if (!window.claude) {
      // Normal browser download (GitHub Pages, etc.)
      const url = URL.createObjectURL(new Blob([md], { type: "text/markdown;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      put("wl-backup-at", new Date().toISOString());
      put("wl-backup-sessions", savedSessionCount());
      show(tr("اتحفظ الملف ✅", "File saved ✅"));
      return;
    }
    window.claude.use("downloads").then(dl => {
      if (!dl) throw { code: "unavailable" };
      return dl.save({ filename, data: md });
    }).then(() => {
      put("wl-backup-at", new Date().toISOString());
      put("wl-backup-sessions", savedSessionCount());
      show(tr("اتحفظ الملف ✅", "File saved ✅"));
    }).catch(err => {
      if (err && err.code === "declined") show(tr("إلغيت الحفظ.", "Save cancelled."));
      else fallback();
    });
    return;
  }

  if ((b = q("[data-addset]"))) { changeSets(b.dataset.addset, +1); return; }
  if ((b = q("[data-remset]"))) { changeSets(b.dataset.remset, -1); return; }

  if ((b = q("[data-skip]"))) {
    const date = $("dateInput").value, prog = activeProg();
    if (!prog || isSaved(date, curDay) || date > todayKey()) return;
    const day = prog.days.find(d => d.id === curDay);
    const data = logAll();
    const entry = getEntry(data, date, curDay, day, b.dataset.skip, +b.dataset.si);
    entry.skip = !entry.skip;
    if (entry.skip) entry.done = false;
    logPut(data);
    renderDay();
    return;
  }

  if ((b = q("[data-repeat]"))) {
    const date = $("dateInput").value, prog = activeProg();
    if (!prog || isSaved(date, curDay) || date > todayKey()) return;
    const day = prog.days.find(d => d.id === curDay);
    const exId = b.dataset.repeat;
    const prevSession = lastSession(curDay, exId, date);
    const ex = day && day.exercises.find(x => x.id === exId);
    if (!prevSession || !ex) return;
    const data = logAll();
    ex.weights.forEach((_, si) => {
      const src = prevSession.sets.find(s => s.si === si)?.e;
      if (!src) return;
      const entry = getEntry(data, date, curDay, day, exId, si);
      if (entry.done) return; // never overwrite a set already ticked
      entry.reps = src.reps;
      entry.weight = src.weight;
      entry.u = unitOf(src);
    });
    logPut(data);
    renderDay();
    return;
  }
  if ((b = q("[data-check]"))) {
    const date = $("dateInput").value, prog = activeProg();
    if (!prog || isSaved(date, curDay) || date > todayKey()) return;
    const day = prog.days.find(d => d.id === curDay);
    const data = logAll();
    const entry = getEntry(data, date, curDay, day, b.dataset.check, +b.dataset.si);
    entry.done = !entry.done;
    logPut(data);
    if (entry.done) {
      markExerciseSpan(date, curDay, b.dataset.check);
      giveSetFeedback(date, curDay, day, b.dataset.check, +b.dataset.si, entry, data);
      const restEx = day.exercises.find(x => x.id === b.dataset.check);
      if (restEx) {
        stopTimer(); // a new set always restarts the rest from full
        timer.left = restEx.rest || timerDefault; // fall back to the default rest when this exercise has none
        updateTimerUI();
        const autoStart = getUI().autoRest && !isDayFullyDone(data, date, curDay, day);
        if (autoStart) {
          getAudio();
          if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
          startTimer();
        }
      }
    }
    renderDay();
    renderBanner();
    return;
  }

  if (q("[data-save]")) {
    const date = $("dateInput").value, prog = activeProg();
    const msg = m => { $("saveMsg").textContent = m; };
    if (!prog) return;
    if (isSaved(date, curDay)) { msg(tr("التمرين ده محفوظ بالفعل.", "Already saved.")); return; }
    if (date > todayKey()) { msg(tr("متقدرش تحفظ تاريخ في المستقبل.", "You can't save a future date.")); return; }
    const day = prog.days.find(d => d.id === curDay);
    const data = logAll()[date]?.[curDay] || {};
    // Collect every problem, with the exercise name and the set number.
    const problems = [];
    day.exercises.forEach(ex => {
      const isSec = ex.unit === "sec";
      const name = L(ex.name);
      ex.weights.forEach((_, si) => {
        const e = data[`${ex.id}-${si}`] || {};
        if (e.skip) return;   // skipped sets are not required for saving
        const where = `${name} - ${tr("مجموعة", "set")} ${si + 1}`;
        const r = Number(e.reps), wt = Number(e.weight);
        if (String(e.reps ?? "").trim() === "") {
          problems.push(`${where}: ${isSec ? tr("اكتب المدة (مثال 1:30)", "enter the duration (e.g. 1:30)") : tr("اكتب التكرار", "enter the reps")}`);
        } else if (!Number.isInteger(r) || r < 1 || r > (isSec ? 600 : 50)) {
          problems.push(`${where}: ${isSec ? tr("المدة لازم تكون من 0:01 لـ 10:00", "duration must be 0:01 to 10:00") : tr("التكرار لازم يكون رقم صحيح من 1 لـ 50", "reps must be a whole number from 1 to 50")}`);
        }
        if (String(e.weight ?? "").trim() === "") {
          problems.push(`${where}: ${tr("اكتب الوزن (0 لو مفيش)", "enter the weight (0 if none)")}`);
        } else if (!(wt >= 0 && wt <= 500)) {
          problems.push(`${where}: ${tr("الوزن لازم يكون من 0 لـ 500 كجم", "weight must be 0 to 500 kg")}`);
        }
        if (!e.done) problems.push(`${where}: ${tr("لسه ما علّمتهاش بـ ✓", "not ticked yet ✓")}`);
      });
    });
    if (problems.length) {
      msg(tr("قبل الحفظ لازم تصلّح دول:\n", "Fix these before saving:\n") + problems.join("\n"));
      return;
    }
    const order = get("wl-order-v1", {});
    (order[date] ||= {})[curDay] = day.exercises.map(e => e.id);
    put("wl-order-v1", order);
    const snaps = get("wl-snap-v1", {});
    (snaps[date] ||= {})[curDay] = { progName: prog.name, dayName: day.name, exercises: day.exercises.map(e => ({ id: e.id, name: e.name, muscle: e.muscle, unit: e.unit, weights: e.weights })) };
    put("wl-snap-v1", snaps);
    const summary = sessionSummary(date, curDay, day);
    setSaved(date, curDay, true);
    const newAch = recordAchievements(date);
    const hint = nextAchievementHint();
    const dur = finishSessionDuration(date, curDay);
    curDay = nextDayFor(prog).id;
    showCelebration({ ...summary, newAch, hint, dur, durMissing: dur === null });
    renderDay();
    if ($("saveMsg")) $("saveMsg").textContent = tr("تم الحفظ في السجل ✅", "Saved to history ✅");
    renderBanner();
    return;
  }
  if ((b = q("[data-unlock]"))) {
    const key = `unlock|${$("dateInput").value}|${curDay}`;
    if (!confirmTap(key)) { renderDay(); return; }
    setSaved($("dateInput").value, curDay, false);
    renderDay();
    renderBanner();
    return;
  }

  if ((b = q("[data-reset]"))) {
    const date = $("dateInput").value;
    if (!confirmTap(`reset|${date}|${curDay}`)) { renderDay(); return; }
    const data = logAll();
    if (data[date]) delete data[date][curDay];
    logPut(data);
    setSaved(date, curDay, false);
    renderDay();
    renderBanner();
    return;
  }

  if ((b = q("[data-add]"))) {
    const lib = loadLib();
    const prog = lib.programs.find(p => p.id === lib.activeId);
    const day = prog.days.find(d => d.id === curDay);
    const name = $("newName").value.trim();
    const mEl = $("newMuscle");
    const muscle = mEl.dataset.en ? { en: mEl.dataset.en, ar: mEl.dataset.ar } : mEl.value.trim();
    const sets = parseInt($("newSets").value, 10), wt = parseFloat($("newWeight").value) || 0;
    const w = Number.isInteger(sets) && sets >= 1 && sets <= 10 && wt >= 0 && wt <= 500 ? Array(sets).fill(wt) : null;
    if (!name) { $("addMsg").textContent = tr("اكتب اسم التمرين", "Write the exercise name"); return; }
    if (!w) { $("addMsg").textContent = tr("الأوزان: من 1 لـ 10 مجموعات، كل واحدة من 0 لـ 500", "Weights: 1 to 10 sets, each from 0 to 500"); return; }
    day.exercises.push({ id: rid("x"), name: { en: name, ar: $("newNameAr").value.trim() || name }, muscle, weights: w, unit: $("newUnit").value === "sec" ? "sec" : undefined });
    saveLib(lib);
    renderDay();
    return;
  }

  if ((b = q("[data-open]"))) {
    const date = b.dataset.open;
    const saved = savedAll()[date] || {};
    const prog = activeProg();
    const dayId = prog?.days.find(d => saved[d.id])?.id || Object.keys(saved).find(id => saved[id]);
    $("dateInput").value = date;
    const found = dayId && findDay(dayId);
    if (found && found.prog.id !== loadLib().activeId) {
      // The session belongs to another program: first tap asks, second tap switches to it.
      if (!confirmTap(`open|${date}|${dayId}`)) {
        b.textContent = `${date} · ${tr("اضغط تاني للتبديل لبرنامج", "tap again to switch to")} ${L(found.prog.name)}`;
        return;
      }
      const lib = loadLib();
      lib.activeId = found.prog.id;
      saveLib(lib);
      curDay = dayId;
    } else if (dayId && prog?.days.some(d => d.id === dayId)) {
      curDay = dayId;
    }
    go("day");
    return;
  }

  if ((b = q("[data-del-date]"))) {
    // Deletes only THIS day of the date, not the whole date.
    const date = b.dataset.delDate, dayId = b.dataset.delDay;
    // First tap only changes the button text; nothing is re-rendered, so the session stays open.
    if (!confirmTap(`deldate|${date}|${dayId}`)) { b.textContent = tr("اضغط تاني للتأكيد", "Tap again to confirm"); return; }
    const data = logAll();
    if (data[date]) { delete data[date][dayId]; if (!Object.keys(data[date]).length) delete data[date]; }
    logPut(data);
    const s = savedAll();
    if (s[date]) { delete s[date][dayId]; if (!Object.values(s[date]).some(Boolean)) delete s[date]; }
    put("workout-saved-v1", s);
    const dm = get("workout-durations-v1", {});
    if (dm[date]) { delete dm[date][dayId]; if (!Object.keys(dm[date]).length) delete dm[date]; put("workout-durations-v1", dm); }
    renderHistory();
    renderBanner();
    return;
  }

  if (q("[data-newweek]")) {
    const lib = loadLib();
    const prog = lib.programs.find(p => p.id === lib.activeId);
    if (prog) { prog.cycleReset = todayKey(); saveLib(lib); }
    renderHistory();
    return;
  }

  // Programs page
  if ((b = q("[data-activate]"))) {
    const lib = loadLib();
    lib.activeId = b.dataset.activate;
    saveLib(lib);
    curDay = null;
    go("day");
    return;
  }
  if ((b = q("[data-editprog]"))) { editId = b.dataset.editprog; go("editor"); return; }
  if ((b = q("[data-dup]"))) {
    const lib = loadLib();
    const src = lib.programs.find(p => p.id === b.dataset.dup);
    if (src) {
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = rid("p");
      copy.name = { ar: `${L(src.name)} (نسخة)`, en: `${L(src.name)} (copy)` };
      copy.days.forEach(d => { d.id = rid("d"); d.exercises.forEach(x => { x.id = rid("x"); }); });
      lib.programs.push(copy);
      saveLib(lib);
    }
    renderPrograms();
    return;
  }
  if ((b = q("[data-delprog]"))) {
    const id = b.dataset.delprog;
    if (!confirmTap(`delprog|${id}`)) { renderPrograms(); return; }
    const lib = loadLib();
    lib.programs = lib.programs.filter(p => p.id !== id);
    if (lib.activeId === id) lib.activeId = null;
    saveLib(lib);
    renderPrograms();
    return;
  }
  if ((b = q("[data-tpl]"))) {
    const tpl = TEMPLATES.find(t => t.id === b.dataset.tpl);
    const lib = loadLib();
    const p = copyTemplate(tpl);
    lib.programs.push(p);
    saveLib(lib);
    editId = p.id;
    go("editor");
    return;
  }
  if (q("[data-newprog]")) {
    const lib = loadLib();
    const p = { id: rid("p"), name: { ar: "برنامجي الجديد", en: "My new program" }, days: [{ id: rid("d"), name: { ar: "اليوم 1", en: "Day 1" }, exercises: [] }] };
    lib.programs.push(p);
    saveLib(lib);
    editId = p.id;
    go("editor");
    return;
  }

  // Editor
  if ((b = q("[data-dmove]"))) {
    const lib = loadLib();
    const p = lib.programs.find(x => x.id === editId);
    const i = p.days.findIndex(d => d.id === b.dataset.dmove);
    const j = i + Number(b.dataset.dir);
    if (i >= 0 && j >= 0 && j < p.days.length) {
      [p.days[i], p.days[j]] = [p.days[j], p.days[i]];
      saveLib(lib);
      renderEditor();
    }
    return;
  }
  if ((b = q("[data-addday]"))) {
    const lib = loadLib();
    const p = lib.programs.find(x => x.id === b.dataset.addday);
    const n = p.days.length + 1;
    p.days.push({ id: rid("d"), name: { ar: `اليوم ${n}`, en: `Day ${n}` }, exercises: [] });
    saveLib(lib);
    renderEditor();
    return;
  }
  if ((b = q("[data-delday]"))) {
    const id = b.dataset.delday;
    if (!confirmTap(`delday|${id}`)) { renderEditor(); return; }
    const lib = loadLib();
    const p = lib.programs.find(x => x.id === editId);
    p.days = p.days.filter(d => d.id !== id);
    saveLib(lib);
    renderEditor();
    return;
  }
  if ((b = q("[data-xadd]"))) {
    const day = b.dataset.xadd;
    const name = $(`nx-name-${day}`).value.trim();
    const nameAr = $(`nx-nameAr-${day}`).value.trim() || name;
    const mEl = $(`nx-muscle-${day}`);
    const muscle = mEl.dataset.en ? { en: mEl.dataset.en, ar: mEl.dataset.ar } : mEl.value.trim();
    const w = parseWeights($(`nx-w-${day}`).value);
    const msg = m => { const x = $("editMsg"); if (x) x.textContent = m; };
    if (!name) { msg(tr("اكتب اسم التمرين", "Write the exercise name")); return; }
    if (!w) { msg(tr("الأوزان: من 1 لـ 10 مجموعات، كل واحدة من 0 لـ 500", "Weights: 1 to 10 sets, each from 0 to 500")); return; }
    const lib = loadLib();
    const p = lib.programs.find(x => x.id === editId);
    p.days.find(d => d.id === day).exercises.push({ id: rid("x"), name: { en: name, ar: nameAr }, muscle, weights: w });
    saveLib(lib);
    renderEditor();
    return;
  }
  if ((b = q("[data-xdel]"))) {
    const id = b.dataset.xdel;
    if (!confirmTap(`xdel|${id}`)) { renderEditor(); return; }
    const lib = loadLib();
    const p = lib.programs.find(x => x.id === editId);
    const d = p.days.find(x => x.id === b.dataset.day);
    d.exercises = d.exercises.filter(x => x.id !== id);
    saveLib(lib);
    renderEditor();
    return;
  }
});

let pendingRestore = null;
function handleRestoreFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  const show = (html) => { const x = $("restoreMsg"); if (x) x.innerHTML = html; };
  const reader = new FileReader();
  reader.onload = () => {
    let obj = null;
    try { obj = JSON.parse(extractBackupJson(String(reader.result))); } catch (err) { obj = null; }
    if (!obj || obj.app !== "gedo-fit" || !obj.data || typeof obj.data !== "object") {
      pendingRestore = null;
      show(tr("الملف ده مش نسخة صالحة من GEDO FIT.", "This file is not a valid GEDO FIT backup."));
      return;
    }
    pendingRestore = obj;
    show(`<div style="margin-bottom:8px">${tr("الاستعادة هتستبدل كل بياناتك الحالية. متأكد؟", "Restoring replaces all your current data. Are you sure?")}</div>
      <button class="btn danger" data-restore-confirm>${tr("نعم، استعيد النسخة", "Yes, restore it")}</button>`);
  };
  reader.onerror = () => show(tr("ما قدرتش أقرأ الملف. جرّب تاني.", "Could not read the file. Try again."));
  reader.readAsText(f);
  input.value = ""; // allow picking the same file again later
}
function showToast(text, ms = 2200, framed = false) {
  const t = document.createElement("div");
  t.textContent = text;
  t.style.cssText = framed
    ? "position:fixed;bottom:96px;left:50%;transform:translateX(-50%);background:var(--card);color:var(--text);border:2px solid var(--accent);box-shadow:0 6px 18px rgba(0,0,0,.35);padding:10px 16px;border-radius:14px;font-size:.92rem;font-weight:600;z-index:400;width:max-content;max-width:88%;text-align:center;line-height:1.4;"
    : "position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:10px 18px;border-radius:999px;font-size:.95rem;z-index:400;max-width:90%;text-align:center;";
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// ============ Start ============
applyUI();
restoreTimer();
showProfileIfNeeded(() => showWhatsNew());
document.addEventListener("visibilitychange", () => { if (document.hidden) saveTimerState(); else resumeTimer(); syncWakeLock(); });
refreshAll();
for (let sec = 15; sec <= 600; sec += 15) $("durList").insertAdjacentHTML("beforeend", `<option value="${fmtMMSS(sec)}">`);
