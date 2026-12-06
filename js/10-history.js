/* History Manager (Undo/Redo) */
(function() {
  const HMAX = 50;
  const undoBtn = document.getElementById('btn-undo');
  const redoBtn = document.getElementById('btn-redo');
  
  let hist = [];
  let hi = -1;
  let getSnapshotFn = null;
  let restoreFn = null;
  let canOperateFn = null;
  const extras = {};   // sumber riwayat tambahan (mis. 'position'): { get, restore, canOperate }

  function syncUR() {
    if (undoBtn) undoBtn.disabled = hi <= 0;
    if (redoBtn) redoBtn.disabled = hi >= hist.length - 1 || hist.length === 0;
  }

  // Satu langkah riwayat = { r: snapshot rectangle, x: { namaSumber: snapshot } }
  function snap() {
    const x = {};
    Object.keys(extras).forEach(k => { x[k] = extras[k].get(); });
    return { r: getSnapshotFn ? getSnapshotFn() : [], x };
  }
  function apply(s) {
    if (restoreFn) restoreFn(s.r);
    Object.keys(extras).forEach(k => { if (s.x && k in s.x) extras[k].restore(s.x[k]); });
  }
  function canOp() {
    if (canOperateFn && !canOperateFn()) return false;
    return Object.keys(extras).every(k => !extras[k].canOperate || extras[k].canOperate());
  }

  window.pipsHistory = {
    init(opts) {
      getSnapshotFn = opts.getSnapshot;
      restoreFn = opts.restore;
      canOperateFn = opts.canOperate || (() => true);
      this.reset();
    },
    
    // daftarkan sumber riwayat tambahan (dipanggil file objek lain, mis. 11-position.js). Riwayat dimulai ulang dari keadaan sekarang.
    addSource(name, src) {
      extras[name] = src;
      if (getSnapshotFn) this.reset();
    },

    record() {
      if (!getSnapshotFn) return;
      if (hi === -1) { this.reset(); return; }
      hist.length = hi + 1;
      hist.push(snap());
      if (hist.length > HMAX + 1) hist.shift();
      hi = hist.length - 1;
      syncUR();
    },
    
    touch() {
      if (!getSnapshotFn) return;
      if (hi === -1) { this.reset(); return; }
      hist.length = hi + 1;
      hist[hi] = snap();
      syncUR();
    },
    
    reset() {
      if (!getSnapshotFn) return;
      hist = [snap()];
      hi = 0;
      syncUR();
    },
    
    undo() {
      if (!canOp()) return false;
      if (hi <= 0) return false;
      hist[hi] = snap(); // save current state before moving back
      hi--;
      apply(hist[hi]);
      syncUR();
      return true;
    },
    
    redo() {
      if (!canOp()) return false;
      if (hi >= hist.length - 1) return false;
      hist[hi] = snap(); // save current state before moving forward
      hi++;
      apply(hist[hi]);
      syncUR();
      return true;
    },
    
    info() {
      return { steps: Math.max(0, hist.length - 1), at: hi, canUndo: hi > 0, canRedo: hi < hist.length - 1 };
    }
  };

  if (undoBtn) undoBtn.addEventListener('click', () => window.pipsHistory.undo());
  if (redoBtn) redoBtn.addEventListener('click', () => window.pipsHistory.redo());
})();
