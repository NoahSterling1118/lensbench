// GAIA-style practice agent: planner stub + tool router + exact-answer formatter.
// MOCK_CONTRACT only: scripted tools, no live model, no official GAIA questions.
export function formatAnswer(raw) {
  return String(raw).trim().replace(/\s+/g, ' ').replace(/\.+$/, '');
}
export function runAgent(task, tools, maxSteps = 5) {
  const trace = [];
  let state = { task, observation: null };
  for (let step = 0; step < maxSteps; step++) {
    const action = task.plan(state, step);
    if (!action || action.type === 'final') {
      return { answer: formatAnswer(action?.answer ?? ''), trace, steps: step + 1, status: 'COMPLETED' };
    }
    const tool = tools[action.tool];
    if (!tool) { trace.push({ step, error: `unknown_tool:${action.tool}` }); state.observation = 'error:unknown_tool'; continue; }
    try {
      const observation = tool(action.args);
      trace.push({ step, tool: action.tool, observation });
      state.observation = observation;
    } catch (e) {
      trace.push({ step, tool: action.tool, error: String(e.message || e) });
      state.observation = 'error:' + String(e.message || e);
    }
  }
  return { answer: '', trace, steps: maxSteps, status: 'STEP_BUDGET_EXHAUSTED' };
}
export const practiceTools = {
  calculator: ({ expr }) => {
    if (!/^[\d+\-*/(). ]+$/.test(expr)) throw new Error('unsafe_expr');
    return Function(`"use strict"; return (${expr})`)();
  },
  lookup: ({ key }) => ({ capital_france: 'Paris', water_formula: 'H2O' })[key] ?? 'not_found',
};
export function scorePractice(results) {
  const correct = results.filter(r => r.answer === r.expected).length;
  return { correct, total: results.length, rate: results.length ? correct / results.length : null };
}
