"use strict";
const { chapters, questions } = window.CNXH;
const byId = new Map(questions.map(q => [q.id, q]));
const app = document.getElementById("app");
const KEY = "cnxh-v1";

// ---------- Tiến độ lưu trong trình duyệt ----------
function load() {
  const empty = { stats: {}, stars: {}, opts: {}, history: {} };
  try { return { ...empty, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return empty; }
}
const store = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* chế độ riêng tư: bỏ qua */ }
}
function record(q, correct) {
  const s = store.stats[q.id] || { right: 0, wrong: 0 };
  s[correct ? "right" : "wrong"]++;
  s.last = correct;
  store.stats[q.id] = s;
  save();
}

// ---------- Tiện ích ----------
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter(k => k !== null && k !== false && k !== undefined));
  return el;
}
const show = (...nodes) => app.replaceChildren(...nodes.flat().filter(Boolean));
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// Không đảo câu có lựa chọn tham chiếu chữ cái ("Cả A, B, C...") hoặc câu Đúng/Sai
function optionOrder(q, mix) {
  const keys = Object.keys(q.o);
  const fixed = keys.length < 3 || Object.values(q.o).some(t => /(^|\s)C[ảàáâaã]\s+A\b|A,\s*B/i.test(t));
  return mix && !fixed ? shuffle(keys) : keys;
}
const letter = i => "ABCD"[i];
const plain = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

// ---------- Hiển thị một câu hỏi ----------
// order: thứ tự khóa gốc; chữ cái hiển thị luôn là A, B, C, D theo vị trí
function questionCard(q, order, { picked, reveal, onPick, label }) {
  const shown = k => letter(order.indexOf(k));
  const star = h("button", {
    title: "Đánh dấu để ôn lại", "aria-pressed": !!store.stars[q.id],
    onclick: () => {
      if (store.stars[q.id]) delete store.stars[q.id]; else store.stars[q.id] = 1;
      save();
      star.textContent = store.stars[q.id] ? "★ Đã đánh dấu" : "☆ Đánh dấu";
      star.setAttribute("aria-pressed", !!store.stars[q.id]);
    },
  }, store.stars[q.id] ? "★ Đã đánh dấu" : "☆ Đánh dấu");

  return h("div", { class: "card" },
    h("div", { class: "row between" },
      h("span", { class: "muted" }, `${label ? label + " · " : ""}Câu ${q.id} · Chương ${q.c}`), star),
    h("div", { class: "question" }, q.q),
    q.fix === "guess" && h("div", { class: "info" },
      `Đề gốc chỉ còn: “${q.oq}”. Phần còn lại do mình bổ sung theo suy luận (${q.fixwhy}) nên có thể chưa đúng nguyên văn.`),
    q.fix === "typo" && h("div", { class: "muted" }, `Đã sửa lỗi chép đề (${q.fixwhy})`),
    q.lost && h("div", { class: "info" },
      "Đề gốc bị mất phần cuối và không khôi phục được. Hãy dựa vào các lựa chọn để đoán ý hỏi."),
    order.map((k, i) => {
      let cls = "opt";
      if (reveal && k === q.a) cls += " right";
      else if (reveal && k === picked) cls += " wrong";
      else if (k === picked) cls += " picked";
      return h("button", { class: cls, disabled: reveal || !onPick, onclick: onPick && (() => onPick(k)) },
        h("b", {}, letter(i) + "."), h("span", {}, q.o[k]));
    }),
    reveal && !picked && h("div", { class: "muted" }, `Đáp án đúng: ${shown(q.a)}`),
    reveal && q.ex && h("div", { class: "explain" },
      h("b", {}, q.ex[0] ? `Theo giáo trình (tr.${q.ex[0]}): ` : "Ngoài giáo trình 2019: "), q.ex[1]),
    reveal && q.unsure && h("div", { class: "info" },
      "Cần xác nhận: đáp án này đã được sửa nhưng giáo trình không đề cập. Nên hỏi giảng viên."),
    reveal && q.orig && h("div", { class: "muted" },
      `Đề gốc ghi đáp án: ${q.orig.split(",").map(k => q.o[k.trim()]).join(" / ")}` +
      (q.page ? ` · Đã sửa theo giáo trình tr.${q.page}` : "")),
    reveal && q.note && h("div", { class: "info" }, q.note),
  );
}

// ---------- Bộ chọn chương ----------
function chapterPicker(selected, onChange) {
  return h("div", { class: "card" }, chapters.map(ch => {
    const list = questions.filter(q => q.c === ch.chapter);
    const right = list.filter(q => store.stats[q.id]?.last === true).length;
    const wrong = list.filter(q => store.stats[q.id]?.last === false).length;
    return h("label", { class: "chapter" },
      h("input", {
        type: "checkbox", checked: selected.has(ch.chapter),
        onchange: e => { e.target.checked ? selected.add(ch.chapter) : selected.delete(ch.chapter); onChange(); },
      }),
      h("span", {}, `Chương ${ch.chapter}. ${ch.title}`),
      h("span", { class: "muted" }, `${right}/${list.length}`),
      h("span", { class: "bar", title: `${right} đúng, ${wrong} sai` },
        h("i", { class: "good", style: `width:${right / list.length * 100}%` }),
        h("i", { class: "poor", style: `width:${wrong / list.length * 100}%` })),
    );
  }));
}
function savedChapters() {
  // Bản cũ lưu số chương (1-7); chỉ giữ các mã còn hợp lệ, nếu không còn gì thì chọn tất cả
  const valid = new Set(chapters.map(c => c.chapter));
  const kept = (store.opts.chapters ?? []).map(String).filter(c => valid.has(c));
  return new Set(kept.length ? kept : valid);
}
function check(name, text, fallback) {
  return h("label", {}, h("input", {
    type: "checkbox", checked: store.opts[name] ?? fallback,
    onchange: e => { store.opts[name] = e.target.checked; save(); },
  }), " " + text);
}

// ---------- Luyện tập ----------
const SOURCES = {
  all: ["Tất cả câu", () => true],
  new: ["Câu chưa làm", q => !store.stats[q.id]],
  wrong: ["Câu đang sai", q => store.stats[q.id]?.last === false],
  star: ["Câu đã đánh dấu", q => store.stars[q.id]],
  fixed: ["Câu đã sửa đáp án", q => q.orig],
};
let session = null; // phiên luyện tập hoặc thi đang mở

// Mở một lượt luyện tập với danh sách câu cho trước (dùng cho "làm lại câu sai")
// prev = { wrong, total }: kết quả lần trước để so sánh; key: lưu kết quả cho lần sau
function startPractice(list, title, prev = null, key = null) {
  session = { type: "practice", list, i: 0, picks: {}, orders: {}, title, before: prev, key };
  if (location.hash && location.hash !== "#") location.hash = ""; // route() sẽ mở practice()
  else practice();
  window.scrollTo(0, 0);
}
const wrongNow = () => questions.filter(q => store.stats[q.id]?.last === false);

function home() {
  const selected = savedChapters();
  const pool = () => questions.filter(q => selected.has(q.c) && SOURCES[source.value][1](q));
  const source = h("select", { onchange: () => update() },
    Object.entries(SOURCES).map(([v, [t]]) => h("option", { value: v }, t)));
  const start = h("button", {
    class: "primary",
    onclick: () => {
      const key = `p:${[...selected].sort().join(",")}:${source.value}`;
      startPractice(store.opts.random ? shuffle(pool()) : pool(), "", store.history?.[key], key);
    },
  });
  function update() {
    store.opts.chapters = [...selected];
    save();
    const n = pool().length;
    start.textContent = `Bắt đầu (${n} câu)`;
    start.disabled = n === 0;
  }
  const done = Object.keys(store.stats).length;
  const right = Object.values(store.stats).filter(s => s.last).length;

  show(
    h("h1", {}, "Luyện tập"),
    h("p", { class: "muted" }, `Đã làm ${done}/${questions.length} câu, đang đúng ${right}. Chọn đáp án là biết kết quả ngay.`),
    wrongNow().length > 0 && wrongCard(),
    chapterPicker(selected, update),
    h("div", { class: "card row between setup" },
      h("div", { class: "row" }, source, check("random", "Trộn câu", false), check("mix", "Đảo đáp án", false)),
      start),
    h("button", {
      onclick: () => {
        if (!confirm("Xóa toàn bộ tiến độ và câu đã đánh dấu?")) return;
        store.stats = {}; store.stars = {}; save(); home();
      },
    }, "Xóa tiến độ"),
  );
  update();
}

function practice() {
  const s = session;
  const q = s.list[s.i];
  s.orders[q.id] ??= optionOrder(q, store.opts.mix);
  const picked = s.picks[q.id];
  const values = Object.entries(s.picks);
  const correct = values.filter(([id, k]) => byId.get(id).a === k).length;
  const go = i => { s.i = Math.max(0, Math.min(s.list.length - 1, i)); practice(); window.scrollTo(0, 0); };
  s.pick = k => {
    if (s.picks[q.id]) return;
    s.picks[q.id] = k;
    record(q, k === q.a);
    practice();
  };
  s.order = s.orders[q.id];
  s.next = () => go(s.i + 1);
  s.prev = () => go(s.i - 1);

  const last = s.i === s.list.length - 1;
  show(
    s.title && h("div", { class: "muted" }, s.title),
    h("div", { class: "row between muted" },
      h("span", {}, `${s.i + 1}/${s.list.length}`),
      h("span", {}, `Đúng ${correct}/${values.length}`)),
    questionCard(q, s.order, { picked, reveal: !!picked, onPick: s.pick }),
    h("div", { class: "row between actions" },
      h("button", { onclick: s.prev, disabled: s.i === 0 }, "← Trước"),
      h("button", { onclick: summary }, "Kết thúc"),
      last && picked
        ? h("button", { class: "primary", onclick: summary }, "Xem kết quả")
        : h("button", { class: "primary", onclick: s.next, disabled: last }, "Tiếp →")),
    h("p", { class: "muted keys" }, "Phím tắt: A–D hoặc 1–4 để chọn, ← → hoặc Enter để chuyển câu."),
    h("p", { class: "muted swipe" }, "Vuốt trái hoặc phải để chuyển câu."),
  );
}

// Ô "câu đang sai" ở trang chính: làm lại tất cả hoặc theo từng chương
function wrongCard() {
  const all = wrongNow();
  return h("div", { class: "card" },
    h("div", { class: "row between" },
      h("span", {}, `Bạn đang sai ${all.length} câu (lần làm gần nhất).`),
      h("button", { class: "primary", onclick: () => startPractice(shuffle(all), "Làm lại tất cả câu đang sai", { wrong: all.length, total: all.length }) },
        `Làm lại tất cả (${all.length})`)),
    h("div", { class: "muted", style: "margin:10px 0 6px" }, "Hoặc làm lại theo chương:"),
    h("div", { class: "row" }, chapters.map(ch => {
      const list = all.filter(q => q.c === ch.chapter);
      return list.length > 0 && h("button", {
        onclick: () => startPractice(shuffle(list), `Làm lại câu sai · Chương ${ch.chapter}. ${ch.title}`, { wrong: list.length, total: list.length }),
      }, `Chương ${ch.chapter}: ${list.length} câu`);
    })),
  );
}

// So với lần trước: chúc mừng khi sai ít hơn (chỉ so khi làm cùng số câu)
function compareCard(prev, wrong, total) {
  if (!prev || prev.total !== total) return null;
  const diff = prev.wrong - wrong;
  if (diff > 0) {
    return h("div", { class: "congrats" },
      h("b", {}, `🎉 Chúc mừng! Bạn đã làm sai ít hơn ${diff} câu so với lần trước.`),
      h("div", {}, `Lần trước sai ${prev.wrong} câu, lần này sai ${wrong} câu.`));
  }
  return h("div", { class: "muted", style: "margin-top:6px" },
    diff === 0 ? `Bằng lần trước: sai ${wrong} câu.` : `Lần trước sai ${prev.wrong} câu, lần này sai ${wrong} câu. Cố lên!`);
}
function saveHistory(key, wrong, total) {
  if (!key) return;
  store.history = store.history || {};
  store.history[key] = { wrong, total };
  save();
}

// Tổng kết một lượt luyện tập, cho làm lại ngay các câu sai trong lượt
function summary() {
  const s = session;
  session = null;
  const done = s.list.filter(q => s.picks[q.id]);
  if (!done.length) return home();
  const wrong = done.filter(q => s.picks[q.id] !== q.a);
  const finished = done.length === s.list.length;
  if (finished) saveHistory(s.key, wrong.length, done.length);
  show(
    h("h1", {}, "Kết quả lượt luyện tập"),
    h("div", { class: "card" },
      h("div", { class: "score" }, `${done.length - wrong.length}/${done.length}`),
      h("div", {}, wrong.length ? `Sai ${wrong.length} câu.` : "Bạn trả lời đúng hết các câu đã làm."),
      done.length < s.list.length && h("div", { class: "muted" }, `Chưa làm ${s.list.length - done.length} câu trong lượt này.`),
      finished && compareCard(s.before, wrong.length, done.length)),
    h("div", { class: "row" },
      wrong.length > 0 && h("button", { class: "primary", onclick: () => startPractice(shuffle(wrong), "Làm lại câu sai của lượt vừa rồi", { wrong: wrong.length, total: wrong.length }) },
        `Làm lại ${wrong.length} câu sai`),
      h("button", { onclick: home }, "Về trang chính")),
    wrong.length > 0 && h("h2", {}, `Câu sai (${wrong.length})`),
    wrong.map(q => questionCard(q, s.orders[q.id], { picked: s.picks[q.id], reveal: true })),
  );
  window.scrollTo(0, 0);
}

// ---------- Thi thử ----------
// Chia số câu theo tỉ lệ từng chương (phần dư lớn nhất)
function sample(chs, count) {
  const groups = chs.map(c => shuffle(questions.filter(q => q.c === c)));
  const total = groups.reduce((n, g) => n + g.length, 0);
  const n = Math.min(count, total);
  const quota = groups.map(g => g.length / total * n);
  const take = quota.map(Math.floor);
  quota.map((v, i) => [v - take[i], i]).sort((a, b) => b[0] - a[0])
    .slice(0, n - take.reduce((a, b) => a + b, 0)).forEach(([, i]) => take[i]++);
  return shuffle(groups.flatMap((g, i) => g.slice(0, take[i])));
}

function examSetup() {
  if (session?.type === "exam") return exam();
  const selected = savedChapters();
  const count = h("input", { type: "number", min: 1, max: questions.length, value: store.opts.count ?? 40 });
  const minutes = h("input", { type: "number", min: 0, max: 300, value: store.opts.minutes ?? 45 });
  const start = h("button", {
    class: "primary",
    onclick: () => {
      const n = Math.max(1, parseInt(count.value, 10) || 40);
      const m = Math.max(0, parseInt(minutes.value, 10) || 0);
      Object.assign(store.opts, { count: n, minutes: m });
      save();
      const list = sample([...selected], n);
      const key = `e:${[...selected].sort().join(",")}:${list.length}`;
      session = {
        type: "exam", list, i: 0, picks: {}, key, before: store.history?.[key],
        orders: Object.fromEntries(list.map(q => [q.id, optionOrder(q, store.opts.examMix ?? true)])),
        reveal: store.opts.examReveal ?? true,
        end: m ? Date.now() + m * 60000 : null,
      };
      exam();
    },
  }, "Bắt đầu thi");
  show(
    h("h1", {}, "Thi thử"),
    h("p", { class: "muted" }, "Câu hỏi lấy ngẫu nhiên theo tỉ lệ từng chương. Bỏ chọn \"Hiện đáp án ngay\" nếu muốn thi như thật, chỉ xem đáp án sau khi nộp bài."),
    chapterPicker(selected, () => { store.opts.chapters = [...selected]; save(); start.disabled = !selected.size; }),
    h("div", { class: "card row between setup" },
      h("div", { class: "row" },
        h("label", {}, "Số câu ", count),
        h("label", {}, "Phút (0 = không giới hạn) ", minutes),
        check("examMix", "Đảo đáp án", true),
        check("examReveal", "Hiện đáp án ngay sau mỗi câu", true)),
      start),
  );
  start.disabled = !selected.size;
}

function clock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

function exam() {
  const s = session;
  if (s.end && Date.now() >= s.end) return submit();
  const q = s.list[s.i];
  const go = i => { s.i = Math.max(0, Math.min(s.list.length - 1, i)); exam(); window.scrollTo(0, 0); };
  s.order = s.orders[q.id];
  s.pick = k => {
    if (s.reveal && s.picks[q.id]) return;
    s.picks[q.id] = k;
    exam();
  };
  s.next = () => go(s.i + 1);
  s.prev = () => go(s.i - 1);
  const answered = Object.keys(s.picks).length;

  show(
    h("div", { class: "row between sticky" },
      h("span", {}, `Đã trả lời ${answered}/${s.list.length}` +
        (s.reveal ? ` · Đúng ${s.list.filter(x => s.picks[x.id] === x.a).length}` : "")),
      s.end && h("b", { id: "clock" }, clock(s.end - Date.now())),
      h("button", {
        class: "primary",
        onclick: () => {
          const left = s.list.length - answered;
          if (!left || confirm(`Còn ${left} câu chưa trả lời. Vẫn nộp bài?`)) submit();
        },
      }, "Nộp bài")),
    questionCard(q, s.order, {
      picked: s.picks[q.id], reveal: !!(s.reveal && s.picks[q.id]), onPick: s.pick, label: `${s.i + 1}/${s.list.length}`,
    }),
    h("div", { class: "row between actions" },
      h("button", { onclick: s.prev, disabled: s.i === 0 }, "← Trước"),
      h("button", { onclick: () => { if (confirm("Hủy bài thi này?")) { session = null; examSetup(); } } }, "Hủy bài"),
      h("button", { onclick: s.next, disabled: s.i === s.list.length - 1 }, "Tiếp →")),
    h("h2", {}, "Danh sách câu"),
    h("div", { class: "grid" }, s.list.map((x, i) => h("button", {
      class: `${s.picks[x.id] ? (s.reveal ? (s.picks[x.id] === x.a ? "gright" : "gwrong") : "done") : ""} ${i === s.i ? "current" : ""}`,
      onclick: () => go(i),
    }, String(i + 1)))),
  );
}

function submit() {
  const s = session;
  session = null;
  // Câu bỏ trống tính là sai trong điểm, nhưng không ghi vào tiến độ
  s.list.forEach(q => { if (s.picks[q.id]) record(q, s.picks[q.id] === q.a); });
  const right = s.list.filter(q => s.picks[q.id] === q.a).length;
  const missed = s.list.filter(q => s.picks[q.id] !== q.a);
  saveHistory(s.key, missed.length, s.list.length);
  show(
    h("h1", {}, "Kết quả"),
    h("div", { class: "card" },
      h("div", { class: "score" }, `${(right / s.list.length * 10).toFixed(1)} / 10`),
      h("div", {}, `Đúng ${right}/${s.list.length} câu.`),
      compareCard(s.before, missed.length, s.list.length),
      chapters.map(ch => {
        const list = s.list.filter(q => q.c === ch.chapter);
        const bad = list.filter(q => s.picks[q.id] !== q.a);
        return list.length > 0 && h("div", { class: "row between muted", style: "margin-top:6px" },
          h("span", {}, `Chương ${ch.chapter}: ${list.length - bad.length}/${list.length}`),
          bad.length > 0 && h("button", {
            onclick: () => startPractice(shuffle(bad), `Làm lại câu sai của bài thi · Chương ${ch.chapter}`, { wrong: bad.length, total: bad.length }),
          }, `Làm lại ${bad.length} câu`));
      })),
    h("div", { class: "row" },
      missed.length > 0 && h("button", { class: "primary", onclick: () => startPractice(shuffle(missed), "Làm lại câu sai của bài thi", { wrong: missed.length, total: missed.length }) },
        `Làm lại ${missed.length} câu sai`),
      h("button", { onclick: examSetup }, "Thi đề khác")),
    missed.length > 0 && h("h2", {}, `Câu sai hoặc bỏ trống (${missed.length})`),
    missed.map(q => questionCard(q, s.orders[q.id], { picked: s.picks[q.id], reveal: true })),
  );
  window.scrollTo(0, 0);
}

// ---------- Tra cứu ----------
function search() {
  const input = h("input", { type: "search", placeholder: "Tìm theo nội dung hoặc số câu (không cần dấu)", oninput: () => run(true) });
  const chapter = h("select", { onchange: () => run(true) },
    h("option", { value: "" }, "Mọi chương"),
    chapters.map(c => h("option", { value: c.chapter }, `Chương ${c.chapter}`)));
  const results = h("div");
  let limit = 30;
  function run(reset) {
    if (reset) limit = 30;
    const term = plain(input.value.trim());
    const found = questions.filter(q =>
      (!chapter.value || q.c === chapter.value) &&
      (!term || q.id === term || plain([q.q, ...Object.values(q.o)].join(" ")).includes(term)));
    results.replaceChildren(
      h("p", { class: "muted" }, `${found.length} câu`),
      ...found.slice(0, limit).map(q => questionCard(q, Object.keys(q.o), { picked: null, reveal: true })),
    );
    if (found.length > limit) {
      results.append(h("button", { onclick: () => { limit += 50; run(false); } }, "Xem thêm"));
    }
  }
  show(h("h1", {}, "Tra cứu"), h("div", { class: "row" }, input, chapter), results);
  run(true);
}

// ---------- Điều hướng ----------
function route() {
  const page = location.hash.slice(1) || "home";
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === page));
  if (page === "exam") return examSetup();
  if (session?.type === "practice" && page === "home") return practice();
  if (page === "search") return search();
  home();
}
addEventListener("hashchange", route);

function inSession() {
  const page = location.hash.slice(1) || "home";
  return !!session && ((session.type === "practice" && page === "home") || (session.type === "exam" && page === "exam"));
}
document.addEventListener("keydown", e => {
  if (e.target.tagName === "SELECT") return;
  if (!inSession() || e.ctrlKey || e.metaKey || e.altKey) return;
  const i = "abcd".indexOf(e.key.toLowerCase()) >= 0 ? "abcd".indexOf(e.key.toLowerCase()) : "1234".indexOf(e.key);
  if (i >= 0 && session.order[i]) session.pick(session.order[i]);
  else if (e.key === "ArrowRight" || (e.key === "Enter" && e.target === document.body)) session.next();
  else if (e.key === "ArrowLeft") session.prev();
});

// Vuốt ngang để chuyển câu
let touch = null;
document.addEventListener("touchstart", e => {
  touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
document.addEventListener("touchend", e => {
  if (!touch || !inSession()) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  touch = null;
  if (Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return;
  if (dx < 0) session.next(); else session.prev();
}, { passive: true });

// ---------- Giao diện sáng / tối ----------
const themeSelect = document.getElementById("theme");
const darkQuery = matchMedia("(prefers-color-scheme: dark)");
function applyTheme(value) {
  if (value === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  // Đổi màu thanh trạng thái của điện thoại theo giao diện
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.documentElement).getPropertyValue("--card").trim();
}
try { themeSelect.value = localStorage.getItem("cnxh-theme") || "auto"; } catch { themeSelect.value = "auto"; }
themeSelect.addEventListener("change", () => {
  try { localStorage.setItem("cnxh-theme", themeSelect.value); } catch { /* bỏ qua */ }
  applyTheme(themeSelect.value);
});
darkQuery.addEventListener("change", () => applyTheme(themeSelect.value));
applyTheme(themeSelect.value);

setInterval(() => {
  if (session?.type !== "exam" || !session.end) return;
  if (Date.now() >= session.end) {
    history.replaceState(null, "", "#exam");
    submit();
    return;
  }
  const el = document.getElementById("clock");
  if (el) el.textContent = clock(session.end - Date.now());
}, 500);

route();
