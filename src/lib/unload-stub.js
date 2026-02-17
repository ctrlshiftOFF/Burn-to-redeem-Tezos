/**
 * Stub for the "unload" package to avoid the deprecated "unload" event listener warning.
 * Beacon SDK → broadcast-channel → unload; unload registers "unload" (deprecated).
 * We replicate the same API but only use "beforeunload".
 */
var LISTENERS = new Set();
var startedListening = false;

function addBrowser(fn) {
  if (typeof window === 'undefined') return;
  if (typeof window.addEventListener !== 'function') return;
  window.addEventListener('beforeunload', fn, true);
}

function startListening() {
  if (startedListening) return;
  startedListening = true;
  addBrowser(runAll);
}

function add(fn) {
  startListening();
  if (typeof fn !== 'function') {
    throw new Error('Listener is no function');
  }
  LISTENERS.add(fn);
  return {
    remove: function () {
      return LISTENERS.delete(fn);
    },
    run: function () {
      LISTENERS.delete(fn);
      return fn();
    },
  };
}

function runAll() {
  var promises = [];
  LISTENERS.forEach(function (fn) {
    promises.push(fn());
    LISTENERS.delete(fn);
  });
  return Promise.all(promises);
}

function removeAll() {
  LISTENERS.clear();
}

function getSize() {
  return LISTENERS.size;
}

export { add, runAll, removeAll, getSize };
export default { add, runAll, removeAll, getSize };
