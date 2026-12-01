/* Runs the hint solver in the background, so the page never freezes while it thinks. */
import Module from './vendor/dds.js';
import { makeSolver } from './hint-solve.js';

const ready = Module().then(makeSolver);
ready.then(function () { self.postMessage({ loaded: true }); }, function (e) { self.postMessage({ failed: String(e && e.message || e) }); });

self.onmessage = async function (e) {
  const id = e.data.id;
  try {
    const solve = await ready;
    const t = performance.now();
    const scores = solve(e.data.pos);
    self.postMessage({ id: id, scores: scores, ms: performance.now() - t });
  } catch (err) {
    self.postMessage({ id: id, error: String(err && err.message || err) });
  }
};
