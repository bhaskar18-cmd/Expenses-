let activeLocks = 0;

/**
 * Ref-counted body scroll lock so closing or unmounting any modal/overlay
 * always guarantees document.body.style.overflow is restored to ''.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  activeLocks += 1;
  if (activeLocks === 1) {
    document.body.style.overflow = 'hidden';
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks === 0) {
      document.body.style.overflow = '';
    }
  };
}
