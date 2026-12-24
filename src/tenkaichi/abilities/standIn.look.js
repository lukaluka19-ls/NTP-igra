// The stand-in throws a plain orb: a push of the hands for a signature, a bigger gesture for a super.

export const standInLook = Object.freeze({
  pose: ({ ability: { slot } }) => ({ clip: slot === 'super' ? 'cast' : 'throwForward', from: 0, to: 36 }),
});
