import { search } from './mini.js';
self.onmessage = (e) => {
  const { id, fen, opts } = e.data;
  try { self.postMessage({ id, result: search(fen, opts) }); }
  catch (err) { self.postMessage({ id, error: String(err) }); }
};
