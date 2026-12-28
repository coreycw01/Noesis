/**
 * Rounds with a known outcome, for practice. Every case is made up, and every
 * figure can be checked by counting. They come from docs/thinking-games/step-4-rounds.md.
 *
 * `all` balls go into the sieve and `reds` of them are red. Each pour lets
 * through what does not fit what you know, and what stays is what you count.
 */
export interface SievePour {
  /** What the button says, and what fell through once it is pressed. */
  press: string; fell: string;
  /** What is left in the sieve: red ones, then white ones. */
  stays: readonly [number, number];
  /** Where a pour starts from different numbers than the one before it. */
  from?: readonly [number, number];
}
export interface SieveShelfRound {
  id: string; topic: string; name: string; setup: string; ask: string;
  /** One number, a lowest and a highest, or a range of weeks. */
  mode: 'one' | 'span' | 'weeks';
  all: number; reds: number;
  /** What a red ball and a white ball are. */
  red: string; white: string;
  pours: readonly SievePour[];
  /** Where the answer is out of everything that went in, and not out of what stayed. */
  whole?: boolean;
  /** Past results, for the round that asks for weeks. */
  marks?: readonly number[];
  after: string;
}

export const SIEVE_SHELF: readonly SieveShelfRound[] = [
  { id: 'card', topic: 'Money', name: 'The card alert', mode: 'one', all: 1000, reds: 5, red: 'fraud', white: 'good payments',
    setup: 'Your bank flags a payment. Out of 1,000 payments like yours, 5 are fraud. The alert catches 4 of those. It also flags 40 of the 995 good ones.',
    ask: 'How likely is it that your flagged payment is fraud?',
    pours: [{ press: 'Pour out what wasn’t flagged', fell: '956 payments were never flagged, so they fell through.', stays: [4, 40] }],
    after: 'The alert catches most fraud. But good payments are so common that even a few mistakes outnumber it. Checking the payment still makes sense, because checking is cheap.' },
  { id: 'storm', topic: 'News', name: 'The storm warning', mode: 'one', all: 100, reds: 20, red: 'storms', white: 'calm days',
    setup: 'In 100 autumn days, 20 have storms. The local warning went out before 18 of them. It also went out on 8 of the 80 calm days.',
    ask: 'There’s a warning today. How likely is a storm?',
    pours: [{ press: 'Pour out the days with no warning', fell: '74 days had no warning, so they fell through.', stays: [18, 8] }],
    after: '“Most warnings are false” isn’t a rule. Storms aren’t rare here, so this warning is right more often than not. It depends on what you pour in.' },
  { id: 'silence', topic: 'Work', name: 'No word yet', mode: 'one', all: 100, reds: 10, red: 'offers', white: 'rejections',
    setup: '100 people applied and 10 will get offers. By day five, 9 of those 10 have heard. So have 30 of the 90 who are turned down. It’s day six and you’ve heard nothing.',
    ask: 'What’s your chance of an offer now?',
    pours: [{ press: 'Pour out everyone who has heard', fell: '39 people have heard, so they fell through.', stays: [1, 60] }],
    after: 'It started at 10%. Silence counts here only because offers usually come fast. If both kinds of news went out at the same pace, silence would tell you nothing.' },
  { id: 'tracker', topic: 'Health habits', name: 'The sleep tracker', mode: 'one', all: 30, reds: 6, red: 'bad nights', white: 'good nights',
    setup: 'Over 30 nights, your morning notes call 6 bad. Your tracker flagged 5 of those 6, and 8 of the 24 good ones. Your partner kept notes too. Of the 13 flagged nights, they called 4 of the 5 bad ones restless, and 2 of the 8 good ones.',
    ask: 'When the tracker and your partner both say it was a bad night, how likely is it that it was?',
    pours: [{ press: 'Pour out the nights the tracker didn’t flag', fell: '17 nights weren’t flagged, so they fell through.', stays: [5, 8] },
      { press: 'Now pour through your partner’s notes', fell: '7 more weren’t restless, so they fell through.', stays: [4, 2] }],
    after: 'The tracker alone gave 5 of 13, about 38%. The second check helped because your partner makes different mistakes. A second tracker on the same wrist might repeat the first one’s. “Bad” here is only your own morning note.' },
  { id: 'sunday', topic: 'Family', name: 'Everyone on Sunday', mode: 'one', all: 100, reds: 100, red: 'Sundays', white: '', whole: true,
    setup: 'Five relatives are coming to Sunday lunch. You’re 90% sure of each one.',
    ask: 'How sure are you that all five will come?',
    pours: [{ press: 'Pour 100 Sundays through the first relative', fell: '10 Sundays fell through, because the first one didn’t come.', stays: [90, 0] }, { press: 'Now the second', fell: '9 more fell through.', stays: [81, 0] }, { press: 'Now the third', fell: '8 more fell through.', stays: [73, 0] }, { press: 'Now the fourth', fell: '7 more fell through.', stays: [66, 0] }, { press: 'Now the fifth', fell: '7 more fell through.', stays: [59, 0] }],
    after: 'That holds if their reasons for missing it have nothing to do with each other. If all five share one car, they come or don’t come together, and the answer moves back toward 90%. Being sure of each one isn’t being sure of all of them.' },
  { id: 'dev', topic: 'Friends', name: 'Something came up', mode: 'span', all: 100, reds: 5, red: 'lost interest', white: 'other plans',
    setup: 'Dev cancels: “Something came up.” You think Dev has lost interest. Picture 100 plans with a friend like Dev. Say lost interest lies behind 5 to 10 of them, and always brings this message. The message also comes with 10 to 30 of the other plans.',
    ask: 'What’s the lowest and highest chance that Dev has lost interest?',
    pours: [{ press: 'Pour with the numbers that hurt your idea', fell: '65 plans came with no such message, so they fell through. That’s the lowest.', stays: [5, 30] },
      { press: 'Fill a second sieve with the numbers that help it', fell: '80 plans fell through the second sieve. That’s the highest.', from: [10, 90], stays: [10, 10] }],
    after: 'These numbers are assumed, so swap in your own. The honest answer is a wide range, and it’s no higher than even. The number you know least about is the one to find out.' },
  { id: 'square', topic: 'News', name: 'Nine in ten love it', mode: 'span', all: 1000, reds: 45, red: 'love it', white: 'don’t, or didn’t say', whole: true,
    setup: 'A local site reports, “Nine in ten residents love the new square.” It sent 1,000 surveys. 50 came back, and 45 of those said they love it.',
    ask: 'What share of all 1,000 love it? Give a lowest and a highest.',
    pours: [{ press: 'Count the 950 silent ones as “no”', fell: 'Nothing fell through. Only 45 are sure to love it.', stays: [45, 955] },
      { press: 'Fill a second sieve, counting them as “yes”', fell: 'This is a second sieve. Only 5 are sure not to love it.', from: [995, 5], stays: [995, 5] }],
    after: 'Neither end is likely. The point is that “nine in ten” describes the people who replied. Ask why they replied, or ask a few of the silent ones picked at random.' },
  { id: 'weeks', topic: 'Work', name: 'Three weeks', mode: 'weeks', all: 5, reds: 5, red: 'past projects', white: '', whole: true, marks: [3, 3.9, 4.2, 4.5, 5.4],
    setup: 'You think a project will take three weeks. Your last five took 1.0, 1.3, 1.4, 1.5 and 1.8 times as long as you first said.',
    ask: 'Give a range of weeks you’re 80% sure of.',
    pours: [{ press: 'Pour your last five projects through it', fell: 'The ones outside your range fell through.', stays: [5, 0] }],
    after: 'Three weeks, stretched the way your last five were, comes to 3.0, 3.9, 4.2, 4.5 and 5.4 weeks. The middle one is 4.2. Five projects are a small record, so leave some room above 5.4.' },
  { id: 'jar', topic: 'Friends', name: 'The 90% jar', mode: 'one', all: 10, reds: 10, red: 'plans you called 90%', white: '', whole: true,
    setup: '“All four friends will turn up on Friday.” It feels like 90%. You’ve kept a jar of ten earlier plans you also called 90% sure.',
    ask: 'How sure are you about Friday, before you look in the jar?',
    pours: [{ press: 'Pour out the ones that didn’t happen', fell: '4 of your ten “90%” plans never happened, so they fell through.', stays: [6, 0] }],
    after: 'There’s no exact right number for Friday. But if your 90% were really right nine times in ten, six or fewer out of ten would happen only about 1% of the time. Something nearer 60% fits your record. The jar can’t say why.' },
];
