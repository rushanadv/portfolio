// Set only on the confirmed red-button press. Clear after the next eligible
// tab return, leaving the achievement counter independent.
const key = "signal-tab-return-press-pending";

export function recordTabReturnPress() {
  try {
    sessionStorage.setItem(key, "1");
  } catch {
    // Storage may be unavailable.
  }
}

export function consumeTabReturnPress() {
  try {
    if (sessionStorage.getItem(key) !== "1") return false;
    sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
