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
const host = "fhxnwxtlkhhbiwywtelk.supabase.co";
const key = "sb_publishable_23yoMGIEa9dLDCyu1xzWdQ_1OCFmQIc";
const el = (id) => document.getElementById(id);
let code = sessionStorage.getItem("americano-code") || "";
let state,
  scores = Array(14).fill(null),
  predicting = false,
  busy = false;
function predictionPoints(guess, actual) {
  if (guess == null || actual == null) return 0;
  if (guess === actual) return 3;
  return guess >= 7 === actual >= 7 ? 1 : 0;
}
function render() {
  const { locked, admin, me, picks } = state;
  scores = state.scores;
  const guesses = names.map(() => Array(14).fill(null));
  for (const p of picks) guesses[p.player][p.game] = p.points;
  const mine = guesses[me] ?? Array(14).fill(null);
  el("account").hidden = me === null;
  el("login").hidden = me !== null;
  el("identity").textContent = (names[me] || "") + (admin ? " · מנהל" : "");
  el("standings").hidden = predicting;
  el("forecast").hidden = !predicting;
  el("results").setAttribute("aria-pressed", !predicting);
  el("predictions").setAttribute("aria-pressed", predicting);
  el("lock").hidden = !admin || locked;
  el("reset").hidden = predicting || !admin || !locked;
  el("summary").textContent =
    me === null
      ? "היכנסו עם קוד אישי לצפייה בניחושים"
      : locked
        ? "הניחושים נעולים"
        : "רק אתם רואים את הניחושים שלכם עד הנעילה · " +
          mine.filter((x) => x !== null).length +
          "/14";
  const leaders = names
    .map((name, i) => ({
      name,
      total: guesses[i].reduce(
        (sum, g, k) => sum + predictionPoints(g, scores[k]),
        0,
      ),
    }))
    .sort((a, b) => b.total - a.total);
  el("leaders").innerHTML =
    locked && me !== null
      ? "<table><tr><th>מקום</th><th>שחקן</th><th>נקודות</th></tr>" +
        leaders
          .map(
            (row) =>
              "<tr><td>" +
              (1 + leaders.findIndex((x) => x.total === row.total)) +
              "</td><td>" +
              row.name +
              "</td><td>" +
              row.total +
              "</td></tr>",
          )
          .join("") +
        "</table>"
      : "";
  const editable = predicting ? me !== null && !locked : admin && locked;
  el("rounds").hidden = predicting && me === null;
  const values = predicting ? mine : scores;
  el("rounds").innerHTML = rounds
    .map(
      (round, i) =>
        `<section><h2>סיבוב ${i + 1} · דקות ${i * 12}–${(i + 1) * 12}</h2><div class="games">${round
          .map((teams, j) => {
            const k = i * 2 + j;
            const value = values[k];
            const reveal = predicting && locked && me !== null;
            return `<div class="game"><small>מגרש ${j + 1}</small><div class="a">${teams.slice(0, 2).join(" + ")}</div>
 <div class="score"><select aria-label="ניקוד הזוג הירוק במשחק ${k + 1}" data-k="${k}" ${editable ? "" : "disabled"}><option value="">–</option>${Array.from({ length: 14 }, (_, n) => `<option ${n === value ? "selected" : ""}>${n}</option>`).join("")}</select> : <strong>${value === null ? "–" : 13 - value}</strong></div>
 <div class="b">${teams.slice(2).join(" + ")}</div>
 ${reveal ? `<small>הניחוש שלי למעלה · תוצאה <bdi dir="ltr">${formatScore(scores[k])}</bdi></small><details><summary>כל הניחושים</summary>${names.map((name, n) => `<div>${name} <bdi dir="ltr">${formatScore(guesses[n][k])}</bdi></div>`).join("")}</details>` : ""}</div>`;
          })
          .join("")}</div></section>`,
    )
    .join("");
  update();
}
function formatScore(v) {
  return v === null ? "–" : v + ":" + (13 - v);
}
let refreshPending = false;
async function sync(params = {}, candidate = code) {
  if (busy) {
    refreshPending = true;
    return;
  }
  busy = true;
  const writing = !!params.action;
  if (writing || candidate !== code) el("notice").textContent = "";
  document.querySelectorAll("button,select:not(:disabled)").forEach((x) => {
    x.dataset.pending = "";
    x.disabled = true;
  });
  try {
    const response = await fetch("https://" + host + "/rest/v1/rpc/americano", {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ passcode: candidate, ...params }),
      signal: AbortSignal.timeout(9000),
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.message);
    const changed =
      !state || state.me !== data.me || state.revision !== data.revision;
    state = data;
    code = candidate;
    if (code) sessionStorage.setItem("americano-code", code);
    else sessionStorage.removeItem("americano-code");
    if (code) el("code").value = "";
    if (changed || writing) render();
    el("status").textContent = data.locked
      ? "מסונכרן · הניחושים נעולים"
      : "מסונכרן · הניחושים פתוחים עד נעילת המנהל";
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
el("results").onclick = () => {
  if (!state) return;
  predicting = false;
  render();
};
el("predictions").onclick = () => {
  if (!state) return;
  predicting = true;
  render();
};
el("rounds").onchange = (e) => {
  const k = Number(e.target.dataset.k);
  const previous = predicting
    ? (state.picks.find((p) => p.player === state.me && p.game === k)?.points ??
      null)
    : scores[k];
  sync({
    action: predicting ? "pick" : "score",
    game_id: k,
    previous,
    points_in: e.target.value === "" ? null : Number(e.target.value),
  });
};
el("lock").onclick = () => {
  if (confirm("לנעול לצמיתות ולחשוף את כל הניחושים לשחקנים?"))
    sync({ action: "lock" });
};
el("reset").onclick = () => {
  if (confirm("לאפס את כל התוצאות לכולם? הניחושים יישארו נעולים."))
    sync({ action: "reset", expected_revision: state.revision });
};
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
