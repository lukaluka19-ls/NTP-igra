// add ?touch to the address to try the on-screen controls with a mouse
export const isForcedTouch = () => new URLSearchParams(globalThis.location?.search).has('touch');
