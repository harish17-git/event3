/**
 * Event War Room: orchestration.
 * Mastermind (plan) -> Workhorse (do) -> Devil's Advocate (review), looping rework until approved.
 * Pure logic: checks.js, prompts.js. Network: api.js. DOM: ui.js.
 */
(function () {
  "use strict";
  const MAX_REVIEW_ROUNDS = 3;
  const { SECTIONS } = Checks;

  /** Everything that changes during a run lives in this one object. */
  const state = freshState();

  function freshState() {
    return { event: null, plan: {}, tasks: {}, constraints: [], timesSentBack: {}, caught: 0, curveballs: 0, disputed: 0 };
  }

  /** Run an async step; show any failure to the user instead of crashing. */
  async function guarded(step) {
    try {
      await step();
    } catch (error) {
      UI.setError("Something broke: " + ((error && error.message) || error));
      UI.setBusy(null);
    }
  }

  /** Workhorse completes (or reworks) one section. */
  async function workOn(section, feedback) {
    UI.setBusy("w", `Working on ${section}…`);
    const previous = feedback ? state.plan[section] : undefined;
    state.plan[section] = await Api.askJSON(Prompts.workhorse({
      ev: state.event, section, task: state.tasks[section], constraints: state.constraints, previous, feedback,
    }));
    UI.renderPlan(state.plan, state.event);
  }

  const workOnAll = (feedback) => Promise.all(SECTIONS.map((section) => workOn(section, feedback)));

  /** Devil's Advocate reviews; flagged sections go back to the Workhorse. */
  async function reviewLoop() {
    state.disputed = 0;
    for (let round = 1; round <= MAX_REVIEW_ROUNDS; round++) {
      UI.setBusy("d", `Reviewing, round ${round}…`);
      const review = await Api.askJSON(Prompts.devilsAdvocate({
        ev: state.event, constraints: state.constraints, state: state.plan,
      }));
      const issues = Checks.collectIssues(Checks.hardChecks(state.plan, state.event.budget), review);
      const flagged = Object.keys(issues);
      state.caught += flagged.reduce((count, id) => count + issues[id].length, 0);

      if (!flagged.length) return approve();
      if (round === MAX_REVIEW_ROUNDS) return giveUp(flagged);

      for (const id of flagged) {
        state.timesSentBack[id]++;
        UI.log("d", `❌ Rejected ${id}: ${issues[id].join(" · ")}`);
      }
      await Promise.all(flagged.map((id) => workOn(id, issues[id])));
      UI.log("w", `Fixed ${flagged.join(", ")}. Back to review.`);
    }
  }

  function approve() {
    UI.log("d", "I looked hard. Approved. 🎯");
    SECTIONS.forEach((id) => UI.markApproved(id, state.timesSentBack[id]));
  }

  function giveUp(flagged) {
    state.disputed = flagged.length;
    UI.log("d", "Round limit reached. Remaining nitpicks noted, shipping anyway.");
  }

  function finishRun() {
    UI.renderStats({ caught: state.caught, replans: state.curveballs, readiness: Checks.readiness(state.disputed) });
    UI.setAllDone();
    UI.show("chaos");
    UI.show("actions");
  }

  /** Form submit: plan a brand-new event. */
  async function onSubmit(submitEvent) {
    submitEvent.preventDefault();
    UI.resetRun();
    Object.assign(state, freshState(), { event: UI.readForm() });
    state.timesSentBack = { schedule: 0, budget: 0, checklist: 0 };
    UI.setRunning(true);

    await guarded(async () => {
      const { event } = state;
      UI.setBusy("m", "Breaking it down…");
      UI.log("m", `Reading the brief: ${event.type}, ${event.guests} guests, ${Checks.inr(event.budget)}.`);

      const plan = await Api.askJSON(Prompts.mastermind(event));
      plan.tasks.forEach((task) => { state.tasks[task.id] = task.instruction; });
      state.constraints = plan.constraints || [];
      plan.tasks.forEach((task) => UI.log("m", `→ Workhorse, ${task.id}: ${task.instruction}`));

      UI.show("out");
      await workOnAll();
      UI.log("w", "First drafts done. Sending to the Devil’s Advocate.");
      await reviewLoop();
      finishRun();
    });
    UI.setRunning(false);
  }

  /** Chaos Monkey: change the situation, then re-plan and re-review. */
  async function onCurveball(kind) {
    UI.setCurveballsEnabled(false);
    UI.setError("");
    await guarded(async () => {
      const text = Prompts.CURVEBALLS[kind];
      state.event = Checks.applyCurveball(state.event, kind);
      state.constraints.push(text);
      state.curveballs++;

      const change = kind === "budget" ? ` New budget ${Checks.inr(state.event.budget)}.`
        : kind === "guests" ? ` New guest count ${state.event.guests}.` : "";
      UI.log("m", `🐒 CURVEBALL: ${text}${change} Re-planning.`);
      UI.setBusy("m", "Re-planning…");

      await workOnAll(Prompts.curveballFeedback(state.event, text));
      UI.log("w", "Reworked everything. Over to the Devil’s Advocate.");
      await reviewLoop();
      finishRun();
    });
    UI.setCurveballsEnabled(true);
  }

  function init() {
    UI.setDefaultDate();
    UI.$("f").addEventListener("submit", onSubmit);
    UI.$("chaosbtns").addEventListener("click", (event) => {
      const kind = event.target.dataset && event.target.dataset.k;
      if (kind) onCurveball(kind);
    });
    UI.$("dl").addEventListener("click", () =>
      UI.download("event-plan.md", Checks.toMarkdown(state.plan, state.event)));
  }

  init();
})();
