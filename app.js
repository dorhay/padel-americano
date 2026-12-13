const rounds = [
  [
    ["לירן", "אליאור", "דור", "אלעד"],
    ["רן", "בר", "ארז", "אליאס"],
  ],
  [
    ["רן", "ארז", "דור", "לירן"],
    ["אלעד", "אליאור", "בר", "אליאס"],
  ],
  [
    ["דור", "אליאור", "בר", "ארז"],
    ["אלעד", "לירן", "רן", "אליאס"],
  ],
  [
    ["אליאור", "אליאס", "דור", "רן"],
    ["אלעד", "בר", "לירן", "ארז"],
  ],
  [
    ["דור", "בר", "אלעד", "רן"],
    ["לירן", "אליאס", "אליאור", "ארז"],
  ],
  [
    ["דור", "ארז", "אלעד", "אליאס"],
    ["לירן", "רן", "אליאור", "בר"],
  ],
  [
    ["דור", "אליאס", "לירן", "בר"],
    ["אלעד", "ארז", "אליאור", "רן"],
  ],
];
const names = ["דור", "אלעד", "לירן", "אליאור", "רן", "בר", "ארז", "אליאס"];
function ranking() {
  let t = names.map((n) => ({ n, p: 0, w: 0, g: 0 }));
  rounds.forEach((r, i) =>
    r.forEach((m, j) => {
      let s = scores[i * 2 + j];
      if (s === null) return;
      m.forEach((n, k) => {
        let a = t.find((x) => x.n === n),
          v = k < 2 ? s : 13 - s;
        a.p += v;
        a.w += v >= 7 ? 1 : 0;
        a.g++;
      });
    }),
  );
  return t.sort((a, b) => b.p - a.p || b.w - a.w);
}
function update() {
  document.getElementById("progress").textContent =
    `הושלמו ${scores.filter((x) => x !== null).length} מתוך 14 משחקים`;
  let t = ranking();
  document.getElementById("rank").innerHTML = t
    .map(
      (a, i) =>
        `<tr><td>${t.findIndex((b) => b.p === a.p && b.w === a.w) + 1}</td><td>${a.n}</td><td>${a.p}</td><td>${a.w}</td><td>${a.g}</td></tr>`,
    )
    .join("");
}
if (document.getElementById("copy"))
  document.getElementById("copy").onclick = async () => {
    let s =
      "PADEL AMERICANO\n" +
      ranking()
        .map((a, i) => `${i + 1}. ${a.n} — ${a.p} נקודות, ${a.w} ניצחונות`)
        .join("\n");
    try {
      await navigator.clipboard.writeText(s);
      alert("הדירוג הועתק");
    } catch (e) {
      prompt("העתק את הדירוג", s);
    }
  };
const isForm = !!document.getElementById("ballot");
const host = "fhxnwxtlkhhbiwywtelk.supabase.co";
const key = "sb_publishable_23yoMGIEa9dLDCyu1xzWdQ_1OCFmQIc";
const el = (id) => document.getElementById(id);
let code = sessionStorage.getItem("americano-code") || "";
let state,
  scores = Array(14).fill(null),
  busy = false;
function render() {
  const { admin, me } = state;
  scores = state.scores;
  el("account").hidden = me === null;
  el("login").hidden = me !== null;
  el("identity").textContent = (names[me] || "") + (admin ? " · מנהל" : "");
  if (isForm) return renderForm();
  el("reset").hidden = !admin;
  const editable = admin,
    values = scores;
  el("rounds").innerHTML = rounds
    .map(
      (round, i) =>
        `<section><h2>סיבוב ${i + 1} · דקות ${i * 12}–${(i + 1) * 12}</h2><div class="games">${round
          .map((teams, j) => {
            const k = i * 2 + j;
            const value = values[k];
            return `<div class="game"><small>מגרש ${j + 1}</small><div class="a">${teams.slice(0, 2).join(" + ")}</div>
 <div class="score"><select aria-label="ניקוד הזוג הירוק במשחק ${k + 1}" data-k="${k}" ${editable ? "" : "disabled"}><option value="">–</option>${Array.from({ length: 14 }, (_, n) => `<option ${n === value ? "selected" : ""}>${n}</option>`).join("")}</select> : <strong>${value === null ? "–" : 13 - value}</strong></div>
 <div class="b">${teams.slice(2).join(" + ")}</div>
</div>`;
          })
          .join("")}</div></section>`,
    )
    .join("");
  update();
}
let refreshPending = false;
async function sync(params = {}, candidate = code) {
  if (busy) {
    refreshPending = true;
    return;
  }
  busy = true;
  const writing = !!params.action || !!params.ballot;
  if (writing || candidate !== code) el("notice").textContent = "";
  document.querySelectorAll("button,select:not(:disabled)").forEach((x) => {
    x.dataset.pending = "";
    x.disabled = true;
  });
  try {
    const response = await fetch(
      "https://" +
        host +
        "/rest/v1/rpc/" +
        (isForm ? "predictions" : "americano"),
      {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: candidate, ...params }),
        signal: AbortSignal.timeout(9000),
      },
    );
    const data = await response.json();
    if (!response.ok) throw Error(data.message);
    const changed =
      !state ||
      state.me !== data.me ||
      state.closed !== data.closed ||
      state.revision !== data.revision;
    state = data;
    code = candidate;
    if (code) sessionStorage.setItem("americano-code", code);
    else sessionStorage.removeItem("americano-code");
    if (code) el("code").value = "";
    if (changed || writing) render();
    if (params.ballot) el("notice").textContent = "הטופס נשמר בהצלחה";
    el("status").textContent = isForm
      ? data.count +
        "/8 שלחו · " +
        (data.closed ? "הניחושים נעולים" : "פתוח עד 21:00 או עד שכולם ישלחו")
      : "תוצאות בזמן אמת";
  } catch (error) {
    el("status").textContent = "הסנכרון נכשל · מנסה שוב";
    if (error.message === "invalid code") {
      el("notice").textContent = "קוד שגוי";
      if (candidate === code) {
        sessionStorage.removeItem("americano-code");
        code = "";
      }
    } else if (writing)
      el("notice").textContent = "השינוי לא אושר. בדקו את התוצאה לאחר הרענון.";
    if (state && writing) {
      render();
      refreshPending = true;
    }
  } finally {
    busy = false;
    if (refreshPending) {
      refreshPending = false;
      queueMicrotask(() => sync());
    }
    document.querySelectorAll("[data-pending]").forEach((x) => {
      delete x.dataset.pending;
      x.disabled = false;
    });
  }
}
el("login").onsubmit = (e) => {
  e.preventDefault();
  sync({}, el("code").value.trim());
};
el("exit").onclick = () => {
  sessionStorage.removeItem("americano-code");
  location.reload();
};
if (!isForm) {
  el("rounds").onchange = (e) => {
    const k = Number(e.target.dataset.k);
    const previous = scores[k];
    sync({
      action: "score",
      game_id: k,
      previous,
      points_in: e.target.value === "" ? null : Number(e.target.value),
    });
  };
  el("reset").onclick = () => {
    if (confirm("לאפס את כל התוצאות לכולם?"))
      sync({ action: "reset", expected_revision: state.revision });
  };
}
// Only the public revision triggers a refresh. Private picks travel via RPC.
function subscribe() {
  const socket = new WebSocket(
    "wss://" + host + "/realtime/v1/websocket?apikey=" + key + "&vsn=1.0.0",
  );
  let sequence = 0,
    heartbeat;
  const send = (topic, event, payload) =>
    socket.send(
      JSON.stringify({ topic, event, payload, ref: String(++sequence) }),
    );
  socket.onopen = () => {
    send("realtime:padel", "phx_join", {
      config: {
        broadcast: { self: false },
        presence: { key: "" },
        postgres_changes: [
          { event: "UPDATE", schema: "public", table: "tournament" },
        ],
      },
    });
    heartbeat = setInterval(() => send("phoenix", "heartbeat", {}), 25000);
  };
  socket.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.event === "postgres_changes" || msg.event === "system") sync();
  };
  socket.onclose = () => {
    clearInterval(heartbeat);
    setTimeout(subscribe, 4000);
  };
}
sync();
subscribe();
setInterval(() => {
  if (!document.hidden) sync();
}, 15000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
});
