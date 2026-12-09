/**
 * Prompt builders for the three agents. Pure functions (no DOM, no network) so they can be unit tested.
 * Wording is documented in PROMPTS.md.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Prompts = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const SECTIONS = ["schedule", "budget", "checklist"];

  const LOCAL_CONTEXT =
    "Context: India (Chennai-style); consider local vendors, auspicious timings, monsoon season, " +
    "power backup, vegetarian options, tipping and GST";

  /** JSON shape each section must be returned in. */
  const SHAPES = {
    schedule: '{"items":[{"time":"4:00 PM","title":"","duration_min":30,"note":""}]}',
    budget: '{"items":[{"category":"","amount":0,"note":""}]}',
    checklist: '{"items":[{"task":"","due":"T-14 days","priority":"high|med|low"}]}',
  };

  /** Section-specific rules appended to the Workhorse prompt. */
  const SECTION_RULES = {
    schedule: () => "Use real clock times in order, covering setup through teardown, realistic for the guest count.",
    budget: (ev) => `Budget amounts MUST add up to exactly ${ev.budget}. Include a 5-10% contingency line.`,
    checklist: () => "10-16 concrete tasks with due times relative to the event (e.g. T-30 days, Day-of).",
  };

  /** Curveballs the Chaos Monkey can throw. */
  const CURVEBALLS = {
    rain: "Heavy rain is forecast for the event day; outdoor plans need a backup.",
    budget: "The sponsor cut the budget by 25%.",
    guests: "Guest count jumped by 40%.",
    caterer: "The caterer cancelled 3 days before the event.",
    venue: "The venue now closes at 10 PM sharp.",
  };

  /** One-line description of the event shared by every prompt. */
  function eventContext(ev) {
    return `Event: ${ev.type}; date: ${ev.date}; budget: ₹${ev.budget}; guests: ${ev.guests}; ` +
      `notes: ${ev.notes || "none"}. ${LOCAL_CONTEXT}`;
  }

  /** Mastermind: split the event into three tasks plus shared constraints. */
  function mastermind(ev) {
    return `You are the Mastermind agent. ${eventContext(ev)}.
Break planning into exactly 3 tasks with ids "schedule","budget","checklist", each with a specific instruction tailored to this event (venue style, meals, local context, timing). Also list 4-6 shared constraints every agent must respect (e.g. per-head cost ceiling, meal timing, guest count, key deadlines).
Return ONLY JSON: {"tasks":[{"id":"schedule","instruction":""},{"id":"budget","instruction":""},{"id":"checklist","instruction":""}],"constraints":[""]}`;
  }

  /**
   * Workhorse: do one section. When `previous` and `feedback` are given it is a rework request.
   * @param {{ev:object, section:string, task:string, constraints:string[], previous?:object, feedback?:string[]}} args
   */
  function workhorse({ ev, section, task, constraints, previous, feedback }) {
    const rework = previous
      ? `\nYour previous version:\n${JSON.stringify(previous)}\nThe Devil’s Advocate rejected it. Fix EVERY issue:\n- ${feedback.join("\n- ")}`
      : "";
    return `You are the Workhorse agent in an event-planning team. ${eventContext(ev)}.
Your task (${section}): ${task}
Team constraints: ${constraints.join(" | ")}
Rules: all money in Indian rupees as plain numbers. ${SECTION_RULES[section](ev)}${rework}
Return ONLY JSON in this shape: ${SHAPES[section]}`;
  }

  /** Devil's Advocate: review all three sections against each other. */
  function devilsAdvocate({ ev, constraints, state }) {
    return `You are the Devil’s Advocate. Be strict but fair. ${eventContext(ev)}. Constraints: ${constraints.join(" | ")}
Plan to review:\n${JSON.stringify(state)}
Find REAL mistakes only: conflicting times, meals at silly hours, budget lines unrealistic for ${ev.guests} guests, missing essentials (permits, food, power backup, seating, contingency), checklist items that contradict the schedule or budget, tasks due after the event. Cross-check the three sections against each other.
Return ONLY JSON: {"schedule":["issue"],"budget":["issue"],"checklist":["issue"]} using empty arrays when a section is fine.`;
  }

  /** Feedback sent to the Workhorse when a curveball hits. */
  function curveballFeedback(ev, text) {
    return [`CURVEBALL: ${text} Event is now: ${eventContext(ev)}. Rework this section so the plan survives it.`];
  }

  return { SECTIONS, SHAPES, CURVEBALLS, eventContext, mastermind, workhorse, devilsAdvocate, curveballFeedback };
});
