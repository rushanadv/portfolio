export const workSignal = {
  tunnel: 0,
  velocity: 0,
};

export function resetWorkSignal() {
  Object.assign(workSignal, {
    tunnel: 0,
    velocity: 0,
  });
}
