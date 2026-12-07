'use client';

import { useRef, useState } from 'react';
import { runRoleAction } from '../team-actions.js';
import { outputText } from '../../lib/team-text.js';
import RoleOutput, { BUSINESS_KEY } from './RoleOutput.js';

// Runs the roles of a flow one after the other. Each step is its own server call, so a long flow
// never hits the time limit, and each role gets every earlier output.
export default function FlowRunner({ flow, steps, aiReady }) {
  const [input, setInput] = useState('');
  const [state, setState] = useState(steps.map(() => ({ status: 'idle' })));
  const [running, setRunning] = useState(false);
  const stop = useRef(false);

  const run = async () => {
    if (!input.trim() || running) return;
    stop.current = false;
    setRunning(true);
    let business = '';
    try { business = window.localStorage.getItem(BUSINESS_KEY) || ''; } catch {}
    const fresh = steps.map(() => ({ status: 'idle' }));
    setState(fresh);
    const previous = [];
    for (let i = 0; i < steps.length; i++) {
      if (stop.current) break;
      setState((s) => s.map((x, j) => (j === i ? { status: 'run' } : x)));
      const r = await runRoleAction(steps[i].id, { task: i === 0 ? input : `המשך את התהליך "${flow.name}". הקלט המקורי: ${input}`, business, previous });
      if (!r.ok) {
        setState((s) => s.map((x, j) => (j === i ? { status: 'err', message: r.message } : x)));
        break;
      }
      previous.push({ role: steps[i].name, text: outputText(r.output) });
      setState((s) => s.map((x, j) => (j === i ? { status: 'done', output: r.output } : x)));
    }
    setRunning(false);
  };

  return (
    <div className="flow-run">
      <form className="panel" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label className="field">
          {flow.ask}
          <textarea rows={6} value={input} onChange={(e) => setInput(e.target.value)} placeholder={flow.ph} maxLength={8000} />
        </label>
        <div className="submit-row">
          <div className="row">
            <button className="btn primary big" disabled={!aiReady || running || !input.trim()}>{running ? 'התהליך רץ…' : `הפעל ${steps.length} סוכנים ברצף`}</button>
            {running && <button type="button" className="chip" onClick={() => { stop.current = true; }}>עצור אחרי השלב הנוכחי</button>}
          </div>
        </div>
      </form>

      <ol className="flow-steps">
        {steps.map((s, i) => {
          const st = state[i];
          return (
            <li key={s.id} className={`fs ${st.status}`}>
              <div className="fs-head">
                <span className="fs-n">{s.n}</span>
                <div>
                  <h3>{s.name}</h3>
                  <p className="sub">{s.does}</p>
                </div>
                <span className={`pill ${st.status === 'done' ? 'ok' : st.status === 'err' ? 'bad' : st.status === 'run' ? 'warn' : ''}`}>
                  <span className="dot" />
                  {{ idle: 'ממתין', run: 'עובד…', done: 'סיים', err: 'נכשל' }[st.status]}
                </span>
              </div>
              {st.status === 'err' && <div className="result err">{st.message}</div>}
              {st.output && (
                <details className="fs-body" open={i === steps.length - 1 || state.filter((x) => x.output).length === i + 1}>
                  <summary>{st.output.summary}</summary>
                  <RoleOutput output={st.output} compact />
                </details>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
