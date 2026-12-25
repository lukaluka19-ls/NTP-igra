// What each signature and super is called and what is called out as it begins, in both games.
// The keys are the ones `signature` and `superAbility` name in characters.js.
// name: as the menus say it. shout: the words over the fighter. voice: what is spoken when there is no
// recording (voices.js). voiceRate, voicePitch: how it is spoken, where the usual does not suit.

export const MOVE_TEXTS = Object.freeze({
  barbell: Object.freeze({ name: '200 KG WHIRLWIND', shout: '200 KG!', voice: 'Two hundred kilos!' }),
  beer: Object.freeze({ name: 'BARREL OF BEER', shout: 'GLUG GLUG GLUG', voice: 'Cheers!' }),
  bench: Object.freeze({ name: 'BENCH PRESS', shout: 'BENCH PRESS!', voice: 'Bench press!' }),
  book: Object.freeze({ name: 'HISTORY BOOK', shout: 'HISTORY LESSON!', voice: 'History lesson!' }),
  centaur: Object.freeze({ name: 'CENTAUR CHARGE', shout: 'CENTAUR!', voice: 'Centaur!' }),
  chair: Object.freeze({ name: 'HERMAN MILLER CHAIR', shout: 'HERMAN MILLER!', voice: 'Herman Miller!' }),
  context: Object.freeze({ name: 'CONTEXT WINDOW', shout: 'CONTEXT WINDOW!', voice: 'Context window!' }),
  corner: Object.freeze({ name: 'CORNER KICK', shout: 'KORNER!', voice: 'Korner!' }),
  egg: Object.freeze({ name: 'FACE EGG', shout: 'EGGSELLENT!', voice: 'Eggsellent!' }),
  elephant: Object.freeze({ name: 'ELEPHANT RIDE', shout: 'ELEPHANT!', voice: 'Make way!' }),
  flood: Object.freeze({ name: 'BEER FLOOD', shout: 'BEER FLOOD!', voice: 'Beer flood!' }),
  foosball: Object.freeze({ name: 'FOOSBALL TRAP', shout: 'FOOSBALL!', voice: 'Foosball!' }),
  football: Object.freeze({ name: 'FOOTBALL SHOT', shout: 'GOLAZO!', voice: 'Golazo!' }),
  guitar: Object.freeze({ name: 'DIZZY RIFF', shout: 'ONE, TWO, THREE, FOUR!', voice: 'One, two, three, four!' }),
  headbutt: Object.freeze({ name: 'KORNER HEADBUTT', shout: 'NE BIH JA IZ KORNERAAA!', voice: 'Ne bih ja iz korneraaa!' }),
  levitation: Object.freeze({ name: 'LEVITATION SLAM', shout: 'LEVITATE!', voice: 'Levitate.' }),
  lift: Object.freeze({ name: 'ARENA LIFT', shout: 'EVERYTHING SLIDES TO YOUR SIDE!', voice: 'Hup!' }),
  overflow: Object.freeze({ name: 'STACK OVERFLOW', shout: 'STACK OVERFLOW!', voice: 'Stack overflow!' }),
  penalty: Object.freeze({ name: 'PENALTY', shout: 'PENALTY!', voice: 'Penalty!' }),
  pills: Object.freeze({ name: '4 RED PILLS', shout: 'FOUR RED PILLS!', voice: 'Four red pills.' }),
  placeholder: Object.freeze({ name: 'GROUND SLAM', shout: 'GROUND SLAM!', voice: 'Ground slam!' }),
  prava: Object.freeze({ name: 'PRAVA VISINA', shout: 'PRAVA VISINA!', voice: 'Prava visina!' }),
  probaj: Object.freeze({ name: 'PROOOBAJJ KICK', shout: 'PROOOBAJJ!', voice: 'Prooooobaj!', voiceRate: 0.6, voicePitch: 0.2 }),
  psychic: Object.freeze({ name: 'PSYCHIC BLAST', shout: 'MIND CONTROL!', voice: 'Look into my eyes.' }),
  pumpkin: Object.freeze({ name: 'PUMPKIN THROW', shout: 'PUMPKIN!', voice: 'Pumpkin!' }),
  pumpkinhead: Object.freeze({ name: 'PUMPKIN HEAD', shout: 'PUMPKIN HEAD!', voice: 'Pumpkin head!' }),
  rage: Object.freeze({ name: 'SPRINT RAGE', shout: 'WHO BROKE THE BUILD?!', voice: 'Who broke the build?' }),
  skewer: Object.freeze({ name: 'HUMAN FOOSBALL', shout: 'HUMAN FOOSBALL!', voice: 'Human foosball!' }),
  sniff: Object.freeze({ name: 'GLUE RUSH', shout: 'SNIIIFF!', voice: 'Ahh, that is the good stuff.' }),
  superglue: Object.freeze({ name: 'SUPERGLUE', shout: 'SUPERGLUE!', voice: 'Superglue!' }),
  tackle: Object.freeze({ name: 'SLIDING TACKLE', shout: 'TACKLE!', voice: 'Tackle!' }),
  tickets: Object.freeze({ name: 'TICKET STORM', shout: 'ASSIGNED TO YOU!', voice: 'Assigned to you!' }),
  tiger: Object.freeze({ name: 'TIGER', shout: 'GET HIM!', voice: 'Go, tiger!' }),
  timesheet: Object.freeze({ name: 'TIMESHEET PENALTIES', shout: 'TIMESHEET PENALTIES!', voice: 'Timesheet penalties!' }),
  tokens: Object.freeze({ name: 'AI AMATERASU', shout: 'AMATERASU.AI', voice: 'Amaterasu' }),
  trovanje: Object.freeze({ name: 'TROVANJE', shout: 'TROVANJE!', voice: 'Trovanje!' }),
});

export const signatureTextsOf = character => MOVE_TEXTS[character.signature] || MOVE_TEXTS.barbell;
export const superTextsOf = character => MOVE_TEXTS[character.superAbility] || MOVE_TEXTS.placeholder;
