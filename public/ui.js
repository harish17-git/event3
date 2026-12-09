/** All DOM access lives here so the orchestration code in app.js stays free of markup details. */
(function (root) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const AGENTS = {
    m: { name: "Mastermind", color: "var(--m)" },
    w: { name: "Workhorse", color: "var(--w)" },
    d: { name: "Devil’s Advocate", color: "var(--d)" },
  };
  const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const FUTURE_DAYS = 30;
  const nextFrame = root.requestAnimationFrame ? root.requestAnimationFrame.bind(root) : (f) => setTimeout(f, 0);
  let frame = 0;

  /** Escape untrusted text (model output) before it goes into innerHTML. */
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
  const show = (id) => $(id).classList.remove("hide");
  const hide = (id) => $(id).classList.add("hide");

  function setDefaultDate() {
    const date = new Date();
    date.setDate(date.getDate() + FUTURE_DAYS);
    $("date").value = date.toISOString().slice(0, 10);
  }

  /** Read the event form. */
  function readForm() {
    return {
      type: $("type").value, date: $("date").value, budget: +$("budget").value,
      guests: +$("guests").value, notes: $("notes").value.trim(),
    };
  }

  function log(agent, text) {
    show("logbox");
    const entry = document.createElement("div");
    entry.className = "l";
    entry.style.setProperty("--c", AGENTS[agent].color);
    entry.innerHTML = `<b>${AGENTS[agent].name}:</b> ${esc(text)}`;
    $("log").appendChild(entry);
    $("log").scrollTop = $("log").scrollHeight;
  }

  /** Highlight one agent as busy (null clears all). */
  function setBusy(agent, text) {
    for (const key of Object.keys(AGENTS)) {
      $("a-" + key).classList.toggle("busy", key === agent);
      if (key === agent) $("s-" + key).textContent = text;
    }
  }

  function setAllDone() {
    setBusy(null);
    for (const key of Object.keys(AGENTS)) $("s-" + key).textContent = "Done ✔";
  }

  const setError = (message) => { $("err").textContent = message; };
  const setRunning = (running) => { $("go").disabled = running; };
  const setCurveballsEnabled = (enabled) =>
    $("chaosbtns").querySelectorAll("button").forEach((b) => { b.disabled = !enabled; });

  /** Reset everything that belongs to a previous run. */
  function resetRun() {
    setError("");
    $("log").innerHTML = "";
    ["out", "actions", "chaos", "stats"].forEach(hide);
  }

  function markApproved(section, timesSentBack) {
    const badge = $("b-" + section);
    badge.textContent = (timesSentBack ? `sent back ${timesSentBack}×, ` : "passed 1st review, ") + "approved";
    badge.className = "badge ok";
  }

  function renderStats({ caught, replans, readiness }) {
    $("stats").innerHTML =
      `<div><b>${caught}</b>mistakes caught before you saw them</div>` +
      `<div><b>${replans}</b>curveballs survived</div><div><b>${readiness}/100</b>readiness score</div>`;
    show("stats");
  }

  const itemsOf = (plan, section) => (plan[section] && plan[section].items) || [];

  function renderSchedule(items) {
    $("schedule").innerHTML = items.map((x) =>
      `<li><b>${esc(x.time)}</b> ${esc(x.title)} <small>${x.duration_min ? esc(x.duration_min) + " min" : ""}</small>` +
      `${x.note ? `<br><span class="nt">${esc(x.note)}</span>` : ""}</li>`).join("");
  }

  function renderBudget(items, ev) {
    const total = items.reduce((sum, x) => sum + (+x.amount || 0), 0);
    const largest = Math.max(1, ...items.map((x) => +x.amount || 0));
    $("budgetv").innerHTML = items.map((x) => {
      const amount = +x.amount || 0;
      return `<div><div class="row"><span>${esc(x.category)}</span><span>${Checks.inr(amount)}</span></div>` +
        `<div class="bar"><i style="width:${((100 * amount) / largest).toFixed(0)}%"></i></div>` +
        `${x.note ? `<span class="nt">${esc(x.note)}</span>` : ""}</div>`;
    }).join("") +
      `<div class="sum">Total ${Checks.inr(total)} of ${Checks.inr(ev.budget)} · about ${Checks.inr(total / ev.guests)} per guest</div>`;
  }

  function renderChecklist(items) {
    $("checklist").innerHTML = items.map((x) =>
      `<label class="ck"><input type="checkbox"><span>${esc(x.task)}<br><span class="nt">${esc(x.due)}</span> ` +
      `<span class="pr ${esc(x.priority)}">${esc(x.priority)}</span></span></label>`).join("");
  }

  /** Redraw the plan; calls are batched into one repaint per animation frame. */
  function renderPlan(plan, ev) {
    root.cancelAnimationFrame && root.cancelAnimationFrame(frame);
    frame = nextFrame(() => {
      renderSchedule(itemsOf(plan, "schedule"));
      renderBudget(itemsOf(plan, "budget"), ev);
      renderChecklist(itemsOf(plan, "checklist"));
    });
  }

  /** Offer a text file to the user as a download. */
  function download(filename, text) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    link.download = filename;
    link.click();
  }

  root.UI = {
    $, show, hide, setDefaultDate, readForm, log, setBusy, setAllDone, setError, setRunning,
    setCurveballsEnabled, resetRun, markApproved, renderStats, renderPlan, download,
  };
})(window);
