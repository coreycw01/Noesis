export const worldScenario = {
  id: 'honesty-and-loyalty',
  title: 'Honesty and loyalty',
  situation: 'A friend privately tells you that a shared report contains a mistake. Your team is about to use the report to make a decision.',
  assumptions: ['The mistake could change the decision.', 'You have time for one conversation before the decision.', 'The friend asked for discretion.'],
  values: ['Honesty', 'Loyalty'],
  actions: {
    'speak-now': { label: 'Flag the mistake before the decision', consequence: 'The team can reconsider its evidence. Your friend may feel that you broke their confidence.' },
    'ask-for-disclosure': { label: 'Give your friend a chance to disclose it', consequence: 'Your friend can correct the report directly. They may decline, and the team could proceed before you can intervene.' },
    'keep-confidence': { label: 'Keep the conversation private', consequence: 'You honor the request for discretion. The team may act on an error that you could have brought to light.' },
  },
} as const;

/* A world is only a world when changing it changes what happens, so the
   Commonwealth is a model rather than a branch: four citizens each hold ten
   resources, each contributes to a shared fund, the fund is multiplied and
   split equally. A simplified public-goods model, not a claim about people. */
export const COMMONWEALTH = {
  id: 'commonwealth',
  title: 'The Commonwealth',
  tension: 'Individualism vs. collectivism',
  citizens: 4,
  endowment: 10,
} as const;

export interface CommonwealthRun {
  fund: number;
  share: number;
  you: number;
  eachOther: number;
  society: number;
  keepingPays: boolean;
}

export function runCommonwealth({ yours, others, multiplier }: { yours: number; others: number; multiplier: number }): CommonwealthRun {
  const { citizens, endowment } = COMMONWEALTH;
  const fund = yours + others * (citizens - 1);
  const share = (fund * multiplier) / citizens;
  const you = endowment - yours + share;
  const eachOther = endowment - others + share;
  return {
    fund, share, you, eachOther,
    society: you + eachOther * (citizens - 1),
    /* Hold everyone else fixed: a contributed resource comes back worth
       multiplier / citizens. Below one, keeping it leaves you better off. */
    keepingPays: multiplier / citizens < 1,
  };
}

export const COMMONWEALTH_PRESETS = [
  { id: 'all-cooperate', label: 'Everyone cooperates', yours: 10, others: 10 },
  { id: 'you-selfish', label: 'You act selfishly', yours: 0, others: 10 },
  { id: 'none-cooperate', label: 'Nobody cooperates', yours: 0, others: 0 },
  { id: 'you-alone', label: 'You alone cooperate', yours: 10, others: 0 },
] as const;

export interface CommonwealthPoint {
  yours: number;
  you: number;
  society: number;
}

/* The same model run across every contribution you could make, holding the
   others and the multiplier where they are. This is what makes the dilemma
   visible: your own line and the commonwealth's line lean opposite ways until
   the multiplier reaches the number of citizens. */
export function commonwealthCurve({ others, multiplier }: { others: number; multiplier: number }): CommonwealthPoint[] {
  return Array.from({ length: COMMONWEALTH.endowment + 1 }, (_, yours) => {
    const { you, society } = runCommonwealth({ yours, others, multiplier });
    return { yours, you, society };
  });
}

/* What one resource is worth when it is contributed, to you and to everyone
   together. Below one, the two readings disagree, which is the whole world. */
export function commonwealthReturns(multiplier: number) {
  return { toYou: multiplier / COMMONWEALTH.citizens, toAll: multiplier };
}
