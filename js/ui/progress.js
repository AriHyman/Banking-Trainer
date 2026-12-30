import { html, useRef, useState } from '../vendor/preact.js';
import { loadUnits } from '../core/content.js';
import { mastery, streak, dayKey } from '../core/progress.js';
import { useStore, update, exportState, importState, resetState, isPersistent } from '../core/store.js';
import { PageHead, Pick, useLoad, Loading, ErrorCard, plural } from './bits.js';
import { Rings } from './icons.js';
import { dueCount, lessonsDone, mainLessons, recitedCount, seedOf, unitStyle } from './units.js';

const BETS = [['sure', 'Sure', 90], ['think', 'Think so', 70], ['guess', 'Guessing', 40]];

export function ProgressScreen() {
  const s = useStore(), load = useLoad(loadUnits, []);
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - 13 + i); return { k: dayKey(d), d, xp: s.days[dayKey(d)] || 0 }; });
  const today = days[13].xp, top = Math.max(s.goal, ...days.map((d) => d.xp));
  const bets = Object.values(s.calib).reduce((a, [n]) => a + n, 0), [sn, sr] = s.calib.sure;
  const verdict = bets < 10 ? 'Answer about ten questions and this starts to mean something.' : sn >= 5 && sr / sn < 0.8 ? 'You are overconfident. When you feel sure, take one more second to say why.' : sn >= 5 && sr / sn > 0.97 && s.calib.think[0] > sn ? 'You know more than you admit. Trust yourself more often.' : 'Your confidence is a fair guide to what you know.';
  return html`<div class="wrap page"><${PageHead} title="Progress"/>
    <div class="panel-dark"><div class="stats"><div class="stat"><span class="v">${streak(s)}</span><span class="l">day streak</span></div><div class="stat"><span class="v">${today}/${s.goal}</span><span class="l">XP today</span></div><div class="stat"><span class="v">${s.xp.toLocaleString('en-US')}</span><span class="l">XP in all</span></div><div class="stat"><span class="v">${dueCount(s, load.data || [])}</span><span class="l">due for review</span></div></div>
      ${s.xp > 0 && html`<div class="days" role="img" aria-label=${`XP over the last 14 days. Today ${today}.`}>${days.map((d) => html`<span><i class=${d.xp >= s.goal ? 'met' : ''} style=${`height:${d.xp ? Math.max(6, (d.xp / top) * 100) : 2}%`}></i><small>${'SMTWTFS'[d.d.getDay()]}</small></span>`)}</div>`}</div>
    ${!isPersistent() && html`<p class="note bad" role="alert">This browser is not letting the site save anything, so progress will be lost when you close the tab. Use Export below to keep a copy.</p>`}
    <section><h2>By unit</h2><p class="muted">Lessons count for 60%, answers from memory for 40%. Unit one counts lessons only.</p>${load.status === 'loading' ? html`<${Loading} what="units" />` : load.status === 'error' ? html`<${ErrorCard} what="The units" retry=${load.retry} />` : html`<ul class="plain unitgrid">${load.data.map((u) => { const m = mastery(s, u); return html`<li style=${unitStyle(u.id)}><a class="card" href=${`#/unit/${u.id}`}><${Rings} value=${m} size=${72} seed=${seedOf(u.id)} /><span><b>${u.title}</b><span class="small muted block">${lessonsDone(s, u)}/${mainLessons(u).length} lessons, ${recitedCount(s, u)}/${u.recite.length} recited</span></span><span class="pct">${Math.round(m * 100)}%</span></a></li>`; })}</ul>`}</section>
    <section class="card"><h2>How well you know what you know</h2><p class="muted">${verdict}</p><div class="calib">${BETS.map(([id, l, want]) => { const [n, r] = s.calib[id], p = n ? Math.round((r / n) * 100) : 0; return html`<div><span class="cl"><b>${l}</b><span class="small muted">${n ? `${r} of ${n} right` : 'No answers yet'}</span></span><span class="ct" aria-hidden="true"><i style=${`width:${p}%`}></i><u style=${`left:${want}%`}></u></span><span class="mono cv">${n ? `${p}%` : ''}</span></div>`; })}</div><p class="small muted">The mark on each bar is a good target: about 90% when sure, 70% when you think so, 40% when guessing.</p></section>
    ${s.prefs.interviews?.length > 0 && html`<section class="card"><h2>Mock interviews</h2><ol class="plain scores">${[...s.prefs.interviews].reverse().slice(0, 8).map((x) => html`<li><span>${new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span><span class="mono">${plural(x.n, 'question')}</span><span class="mono">${Math.round(x.score * 100)}%</span></li>`)}</ol></section>`}
    <section class="card stack"><h2>Your data</h2><${Pick} label="Daily goal" value=${s.goal} onPick=${(g) => update((x) => { x.goal = g; })} options=${[[30, '30 XP, a few minutes'], [50, '50 XP, one lesson'], [100, '100 XP, two lessons'], [200, '200 XP, interview season']]} /><${Data} /></section></div>`;
}

function Data() {
  const file = useRef(null), [msg, setMsg] = useState(null), [sure, setSure] = useState(false);
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportState()], { type: 'application/json' })); a.download = `banking-trainer-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); setMsg(['good', 'Saved a copy to your downloads.']); };
  const open = async (e) => { const f = e.currentTarget.files?.[0]; if (!f) return; const r = importState(await f.text()); setMsg(r.ok ? ['good', 'Progress restored.'] : ['bad', r.error]); e.target.value = ''; };
  return html`<p>Progress lives only in this browser. Export a copy to move to another device or keep a backup. Importing replaces what is here.</p>
    <div class="row"><button type="button" class="btn" onClick=${save}>Export progress</button><button type="button" class="btn" onClick=${() => file.current.click()}>Import a copy</button><input ref=${file} type="file" accept="application/json,.json" hidden onChange=${open} />
    ${!sure ? html`<button type="button" class="btn danger" onClick=${() => setSure(true)}>Reset everything</button>` : null}</div>
    ${sure && html`<div class="note bad" role="alert"><p><b>Erase all progress in this browser?</b> There is no undo. Export first if you might want it back.</p><div class="row"><button type="button" class="btn danger" onClick=${() => { resetState(); setSure(false); setMsg(['good', 'Progress erased.']); }}>Erase it</button><button type="button" class="btn" onClick=${() => setSure(false)}>Keep it</button></div></div>`}
    ${msg && html`<p class=${`note ${msg[0]}`} role="status">${msg[1]}</p>`}`;
}
