const questions = [
  "🥇 מקום ראשון",
  "🥈 מקום שני",
  "🥉 מקום שלישי",
  "מקום אחרון",
  "🔥 הכי הרבה ניצחונות",
  "🤝 הכי הרבה ניצחונות 7:6",
];
const weights = [5, 4, 3, 3, 3, 2];
let lastBallot;
function answers() {
  return [...document.querySelectorAll("#questions select"), el("champ")].map(
    (input) => Number(input.value),
  );
}
function grade(entries) {
  const table = ranking();
  const narrow = names.map(() => 0);
  rounds.flat().forEach((teams, k) => {
    const score = scores[k];
    if (score === 6 || score === 7) {
      const start = score === 7 ? 0 : 2;
      teams
        .slice(start, start + 2)
        .forEach((name) => narrow[names.indexOf(name)]++);
    }
  });
  const most = Math.max(...table.map((x) => x.w));
  return entries
    .map(({ player, answers }) => {
      const hits = answers.slice(0, 6).map((id, k) => {
        const row = table.find((x) => x.n === names[id]);
        if (k === 4) return row.w === most;
        if (k === 5)
          return narrow[id] > 0 && narrow[id] === Math.max(...narrow);
        const target = table[k === 3 ? 7 : k];
        return row.p === target.p && row.w === target.w;
      });
      return {
        player,
        answers,
        total: hits.reduce((sum, hit, k) => sum + (hit ? weights[k] : 0), 0),
        distance: Math.abs(answers[6] - table[0].p),
      };
    })
    .sort((a, b) => b.total - a.total || a.distance - b.distance);
}
function describe(a) {
  return [
    ...questions.map((q, i) => q + " — " + names[a[i]]),
    "נקודות האלוף — " + a[6],
  ];
}
function renderForm() {
  const { me, closed, entries } = state;
  const mine = entries.find((x) => x.player === me)?.answers;
  el("entry").hidden = me === null || closed;
  el("revealed").innerHTML = "";
  if (me === null) return;
  if (closed) {
    const done = scores.every((x) => x !== null);
    const rows = grade(entries);
    el("revealed").innerHTML =
      "<section><h2>" +
      (done ? "דירוג הניחושים" : "הניחושים נחשפו") +
      "</h2><p>" +
      (done
        ? "בשוויון בדירוג השחקנים כל בחירה תואמת מזכה בניקוד."
        : "הדירוג יחושב בסיום 14 המשחקים.") +
      "</p>" +
      rows
        .map((r, i) => {
          const place =
            1 +
            rows.findIndex(
              (x) => x.total === r.total && x.distance === r.distance,
            );
          return (
            "<details><summary>" +
            (done ? place + ". " : "") +
            names[r.player] +
            (done ? " · " + r.total + " נקודות · מרחק " + r.distance : "") +
            "</summary>" +
            describe(r.answers)
              .map((line) => "<p>" + line + "</p>")
              .join("") +
            "</details>"
          );
        })
        .join("") +
      "</section>";
    return;
  }
  const signature = JSON.stringify([me, mine]);
  if (signature === lastBallot) return;
  lastBallot = signature;
  el("questions").innerHTML = questions
    .map(
      (q, k) =>
        `<label><span>${q}<small>${weights[k]} נקודות לניחוש נכון</small></span><select required><option value="">בחר שחקן</option>${names.map((name, i) => `<option value="${i}" ${mine?.[k] === i ? "selected" : ""}>${name}</option>`).join("")}</select></label>`,
    )
    .join("");
  el("amount").value = el("champ").value = mine?.[6] ?? 55;
  el("submit").textContent = mine ? "עדכון הניחושים" : "שליחת ניחושים";
}
document.getElementById("champ").oninput = (e) =>
  (el("amount").value = e.target.value);
document.getElementById("ballot").onsubmit = (e) => {
  e.preventDefault();
  const ballot = answers();
  if (new Set(ballot.slice(0, 4)).size !== 4) {
    el("notice").textContent = "בחרו ארבעה שחקנים שונים לארבעת המיקומים";
    return;
  }
  sync({
    ballot,
    prior: state.entries.find((x) => x.player === state.me)?.answers ?? null,
  });
};
document.getElementById("share").onclick = async () => {
  if (!el("ballot").reportValidity()) return;
  const text = ["🎾 " + names[state.me], ...describe(answers())].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    el("notice").textContent = "הניחושים הועתקו";
  } catch {
    prompt("העתקת ניחושים", text);
  }
};
