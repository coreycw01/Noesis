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
