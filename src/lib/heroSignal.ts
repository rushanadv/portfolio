// Mutable animation values shared by the DOM timelines and the R3F frame loop.
export const heroSignal = {
  hover: 0,
  handoff: 0,
  alert: 0,
  tear: 0,
  screenX: 1,
  screenY: 1,
  blackout: 0,
  rebooted: false,
};

export function resetHeroSignal() {
  Object.assign(heroSignal, {
    hover: 0,
    handoff: 0,
    alert: 0,
    tear: 0,
    screenX: 1,
    screenY: 1,
    blackout: 0,
  });
}
