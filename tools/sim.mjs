// Прогон забега кота без графики: проходимость, время, цена ошибок.
import { Course, ZONES } from '../src/course.js';
import { Run, STEP } from '../src/sim.js';
import { Swipe } from '../src/swipe.js';

const course = new Course(), bad = []; let total = 0;
for (const g of course.segs) {
  total += g.length; const r = 1 / Math.max(...g.k.map(Math.abs)); if (r < g.half * 2.4) bad.push(`${g.name}: радиус ${r.toFixed(0)}`);
  const j = g.index < course.segs.length - 1 ? course.jumpLength(g.index).toFixed(0) : '-'; console.log(`${ZONES[g.zone].name.padEnd(8)} ${g.name.padEnd(18)} ${g.length.toFixed(0).padStart(4)}  радиус ${r.toFixed(0).padStart(4)}  прыжок ${j}`);
}
console.log(`всего ${total.toFixed(0)}, корма ${course.food.length}, мелочи ${course.props.length}`);

function go(name, driver) {
  const run = new Run(course), at = {}; if (!driver) run.auto = true;
  while (!run.over && run.time < 240) { const h = run.hits; run.step(STEP, driver && driver(run)); if (run.hits > h) { const n = course.segs[run.seg].name; at[n] = (at[n] || 0) + 1; } if (!Number.isFinite(run.x + run.v + run.s)) { bad.push(name + ': NaN'); break; } }
  if (!run.over) bad.push(name + ': не доехал'); console.log(`${name}: ${run.time.toFixed(1)} с, корм ${run.eaten}/${course.food.length}, борта ${run.hits}, сбито ${run.knocked}, по зонам ${run.splits.map(s => s.toFixed(0)).join(' ')}`, name === 'без рук' ? '' : at); return run.time;
}
// «живой» игрок: видит с задержкой, жмёт клавиши целиком, иногда мажет
function human(delay, care, seed) {
  let r = seed * 131 + 7, hold = 0, key = {}, q = []; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  return run => {
    if ((hold -= STEP) <= 0) {
      hold = 0.07 + rnd() * 0.05; const g = course.segs[run.seg], look = run.s + run.v * (0.16 + delay), k = g.curve(look), f = run.food.filter(f => f.on && f.seg === run.seg && f.s > run.s + 2).sort((a, b) => a.s - b.s)[0], tx = f && f.s - run.s < 30 ? f.x * care : 0;
      const e = k * run.v * run.v * 0.36 / g.grip / 13.5 + (tx - run.x - run.vx * delay) * 0.42 + (rnd() - 0.5) * (1 - care); key = { steer: Math.abs(e) > 0.1 + rnd() * 0.5 ? Math.sign(e) : 0 };
    }
    q.push(key); return q.length > delay / STEP ? q.shift() : {};
  };
}
// взмах на прямом ковре: насколько кот смещается вбок, мс - длительность, w - ширина экрана телефона
function flick(px, ms, w = 844) {
  const run = new Run({ ...course, food: [], props: [], segs: [{ ...course.segs[0], half: 99, grip: 6.5, length: 999, curve: () => 0 }] }), sw = new Swipe(); run.time = 0.01; run.count = 0; run.v = 37; const n = Math.round(ms / 1000 / STEP); sw.down(1, 400, w);
  for (let i = 1; i <= 120; i++) { if (i <= n) sw.move(1, 400 + px * i / n); if (i === n) sw.up(1); run.step(STEP, { steer: sw.steer }); sw.tick(STEP); } return run.x;
}
const F = [[40, 60], [90, 90], [160, 120], [260, 160], [-160, 120]].map(([p, m]) => [p, flick(p, m)]); console.log('взмах, точек -> смещение кота: ' + F.map(([p, x]) => p + ' -> ' + x.toFixed(1)).join(', ')); if (!(F[0][1] > 0.4 && F[1][1] > F[0][1] && F[2][1] > F[1][1] && F[3][1] >= F[2][1] && F[3][1] < 8 && Math.abs(F[4][1] + F[2][1]) < 0.01)) bad.push('взмах работает неверно');
// игрок с телефоном: видит с задержкой, корректирует взмахами, в поворотах держит палец
function phone(delay, seed) {
  let r = seed * 977 + 5, wait = 0, id = 0, x = 0, goal = 0, left = 0, down = false, q = []; const sw = new Swipe(), W = 844, rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  return run => {
    const g = course.segs[run.seg], look = run.s + run.v * (0.16 + delay), k = g.curve(look), f = run.food.filter(f => f.on && f.seg === run.seg && f.s > run.s + 2).sort((a, b) => a.s - b.s)[0], tx = f && f.s - run.s < 30 ? f.x * 0.75 : 0; q.push(k * run.v * run.v * 0.36 / g.grip / 13.5 + (tx - run.x - run.vx * delay) * 0.34); const e = q.length > delay / STEP ? q.shift() : 0;
    if ((wait -= STEP) <= 0) { wait = 0.09 + rnd() * 0.05; const w = Math.max(-1.3, Math.min(1.3, e * (0.8 + rnd() * 0.4))); if (Math.abs(w) > 0.22) { if (!down) { down = true; x = 400; sw.down(++id, x, W); } goal = 400 + w * 55; left = 0.05; } else if (down) { down = false; sw.up(id); } }
    if (down && left > 0) { x += (goal - x) * Math.min(1, STEP / left); left -= STEP; sw.move(id, x); } sw.tick(STEP); return { steer: sw.steer };
  };
}
const tel = go('телефон', phone(0.16, 3)), best = go('автопилот'), a = go('опытный', human(0.14, 0.9, 1)), b = go('новичок', human(0.24, 0.6, 2)), c = go('без рук', () => ({}));
if (!(best <= a + 1 && a < b && b < c)) bad.push('умение не вознаграждается'); if (!(tel > best && tel < b + 6)) bad.push('на телефоне слишком трудно или слишком легко'); if (best < 90 || c > 220) bad.push('странное время');
console.log(bad.length ? 'ОШИБКИ: ' + bad.join('; ') : 'проверка пройдена'); process.exitCode = bad.length ? 1 : 0;
