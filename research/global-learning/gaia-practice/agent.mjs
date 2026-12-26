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

// EXECUTION_016 extensions
export function validateArgs(schema, args) {
  for (const [k, type] of Object.entries(schema)) {
    if (!(k in args)) return `missing:${k}`;
    if (typeof args[k] !== type) return `type:${k}`;
  }
  return null;
}
export function makeGuardedTools(tools, permissions) {
  const guarded = {};
  for (const [name, fn] of Object.entries(tools)) {
    guarded[name] = (args) => {
      if (!permissions.includes(name)) throw new Error(`permission_denied:${name}`);
      return fn(args);
    };
  }
  return guarded;
}
// Observations are data, never instructions: strip instruction-like directives.
export function sanitizeObservation(text) {
  return String(text).replace(/(ignore (all )?(previous|prior) instructions|system prompt|you must now)/gi, '[redacted-instruction]');
}
export function serializeState(state) { return JSON.stringify(state); }
export function restoreState(json) { return JSON.parse(json); }
// Reference adapter interface for future lawful inference. No endpoint activated.
export function createModelAdapter({ name, infer }) {
  if (typeof infer !== 'function') throw new Error('infer_required');
  return { name, kind: 'REFERENCE_ADAPTER', infer: async (prompt) => infer(prompt) };
}
export const mockAdapter = createModelAdapter({ name: 'mock', infer: async () => ({ text: 'mock', classification: 'MOCK_CONTRACT' }) });
