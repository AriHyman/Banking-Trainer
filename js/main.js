import { html, render, Component, useEffect } from './vendor/preact.js';
import { useRoute } from './ui/router.js';
import { Header, Footer } from './ui/shell.js';
import { NotFound, ErrorCard } from './ui/bits.js';
import { Home } from './ui/home.js';
import { UnitScreen } from './ui/unit.js';
import { LessonScreen, CheckpointScreen, ReviewScreen } from './ui/player.js';
import { ReciteScreen } from './ui/recite.js';
import { InterviewScreen } from './ui/interview.js';
import { DrillScreen } from './ui/drill.js';
import { DealsScreen } from './ui/deals.js';
import { SimsScreen } from './ui/sims.js';
import { PlayScreen } from './ui/labs.js';
import { ReferenceScreen } from './ui/reference.js';
import { BuildScreen } from './ui/build.js';
import { CareerScreen } from './ui/career.js';
import { ToolsScreen } from './ui/tools.js';
import { ProgressScreen } from './ui/progress.js';

const ROUTES = {
  '': ['', () => html`<${Home} />`],
  lesson: ['Lesson', (r) => html`<${LessonScreen} id=${r.arg} />`],
  unit: ['Unit', (r) => html`<${UnitScreen} id=${r.arg} />`],
  checkpoint: ['Checkpoint', (r) => html`<${CheckpointScreen} id=${r.arg} />`],
  review: ['Review', () => html`<${ReviewScreen} />`],
  drill: ['Drills', (r) => html`<${DrillScreen} arg=${r.arg} query=${r.query} />`],
  recite: ['Recite', (r) => html`<${ReciteScreen} unitId=${r.arg} query=${r.query} />`],
  interview: ['Mock interview', () => html`<${InterviewScreen} />`],
  deals: ['Deals', (r) => html`<${DealsScreen} id=${r.arg} query=${r.query} />`],
  sims: ['Simulations', (r) => html`<${SimsScreen} id=${r.arg} />`],
  labs: ['Labs', (r) => html`<${PlayScreen} kind="labs" id=${r.arg} />`],
  games: ['Games', (r) => html`<${PlayScreen} kind="games" id=${r.arg} />`],
  reference: ['Reference', (r) => html`<${ReferenceScreen} query=${r.query} />`],
  build: ['Build', (r) => html`<${BuildScreen} id=${r.arg} />`],
  career: ['Career', () => html`<${CareerScreen} />`],
  tools: ['Tools', () => html`<${ToolsScreen} />`],
  progress: ['Progress', () => html`<${ProgressScreen} />`],
};

class Guard extends Component {
  componentDidCatch(error) { console.error(error); this.setState({ error }); }
  render({ children }, { error }) {
    return error ? html`<div class="wrap page"><${ErrorCard} what="This screen" retry=${() => location.reload()}>Something broke while drawing it. Your progress is safe in this browser.<//></div>` : children;
  }
}

function App() {
  const route = useRoute(), hit = Object.hasOwn(ROUTES, route.name) ? ROUTES[route.name] : null;
  const where = `${route.name}/${route.arg || ''}`;
  useEffect(() => {
    document.title = `${hit?.[0] ? `${hit[0]} | ` : ''}Banking Trainer | Ari Hyman`;
    scrollTo(0, 0);
  }, [where]);
  // Players fill the screen; CSS hides the site frame around them.
  return html`<a class="skip" href="#main" onClick=${(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.setAttribute('tabindex', '-1'); m?.focus(); }}>Skip to content</a>
    <${Header} route=${route} /><main id="main" class="screen"><${Guard} key=${where}>${hit ? hit[1](route) : html`<${NotFound} />`}<//></main><${Footer} />`;
}
const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
