/**
 * Made-up rounds for the Loop. They come from docs/thinking-games/step-4-rounds.md.
 *
 * In a belt round every link is given in the story, so what the circle does can
 * be worked out from the links alone. In a day round there is a small diary, and
 * the person builds the explanation and holds it against the days.
 */
export interface LoopBelt {
  /** The wheel this belt starts from, said as "More coffee brings…". */
  more: string;
  /** What the next wheel does, said both ways. */
  up: string; down: string;
  /** True where the story says more of one brings less of the next. */
  less: boolean;
  slow?: boolean;
}
export interface LoopShelfDay { label: string; text: string; happened: boolean }
interface ShelfBase { id: string; topic: string; name: string; setup: string; after: string }
export interface LoopBeltRound extends ShelfBase {
  mode: 'belts';
  wheels: readonly string[]; belts: readonly LoopBelt[];
  ask: string; choices: readonly string[];
  /** False where the last wheel does not turn the first. */
  closes: boolean;
  /** What starts it again from outside, when it doesn't close. */
  starter?: string;
  /** The first wheel is turned down, not up. */
  down?: boolean;
}
export interface LoopDayRound extends ShelfBase {
  mode: 'days';
  pattern: string; days: readonly LoopShelfDay[]; pieces: readonly string[];
}
export type LoopShelfRound = LoopBeltRound | LoopDayRound;

export const LOOP_SHELF: readonly LoopShelfRound[] = [
  { id: 'walk', mode: 'days', topic: 'Work', name: 'The lunch walk', pattern: 'I skip my walk at lunch',
    setup: 'You meant to walk at lunch all week. You think your messages are to blame. Here are your notes.',
    days: [
      { label: 'Monday', text: 'Client meeting ran to 1:15. Ate at my desk.', happened: true },
      { label: 'Tuesday', text: 'Forty messages waiting. Left the phone in a drawer and walked.', happened: false },
      { label: 'Wednesday', text: 'Opened chat over lunch to clear the messages. Half an hour gone.', happened: true },
      { label: 'Thursday', text: 'No meetings, quiet inbox. Walked.', happened: false },
      { label: 'Friday', text: 'Second meeting ran over. No lunch, rushed all afternoon.', happened: true }],
    pieces: ['Unanswered messages', 'I open chat over lunch', 'I lose the break', 'I start the afternoon rushed'],
    after: 'Chat was there on one of the three days you skipped. Meetings ran over on the other two. And on Tuesday there were plenty of messages, but you still walked. So no single circle covers this week. The meetings happened more often, and a walk booked before the first one would be a small thing to try. Five days can point somewhere. They can’t prove it.' },
  { id: 'coffee', mode: 'belts', topic: 'Health habits', name: 'Afternoon coffee', closes: true,
    setup: 'You’re exhausted every afternoon, so you have a coffee. More coffee means you sleep less. When you sleep more, you’re less tired. When you’re more tired, you want more coffee.',
    wheels: ['Afternoon coffee', 'Hours of sleep', 'Tiredness'],
    belts: [{ more: 'More coffee brings', up: 'more sleep', down: 'less sleep', less: true }, { more: 'More sleep brings', up: 'more tiredness', down: 'less tiredness', less: true }, { more: 'More tiredness brings', up: 'more coffee', down: 'less coffee', less: false }],
    ask: 'Which one do you blame?', choices: ['The coffee', 'The sleep', 'The tiredness'],
    after: 'Whichever you blamed, it’s one wheel of three. “I’m tired because I sleep badly” and “I sleep badly because of the coffee” are both parts of it. Coffee is the easiest one to reach: move the last cup to before noon for two weeks, and note your sleep. Tiredness has other causes too.' },
  { id: 'room', mode: 'belts', topic: 'Family', name: 'The teenager’s room', closes: true,
    setup: 'His room is always half a mess. More mess brings more nagging from you. More nagging brings more tidying from him. More tidying brings less mess.',
    wheels: ['Mess', 'Your nagging', 'His tidying'],
    belts: [{ more: 'More mess brings', up: 'more nagging', down: 'less nagging', less: false }, { more: 'More nagging brings', up: 'more tidying', down: 'less tidying', less: false }, { more: 'More tidying brings', up: 'more mess', down: 'less mess', less: true }],
    ask: 'If you both carry on like this, what will the mess do?', choices: ['Get worse', 'Get better', 'Stay about the same'],
    after: 'It works like a thermostat, and your patience is the setting. He tidies when you nag, so the room stays just below your limit. Nagging harder might lower the level, but it keeps you in the job. To change that, tidying needs a trigger that isn’t you.' },
  { id: 'january', mode: 'belts', topic: 'Money', name: 'Broke every January', closes: false, starter: 'December comes round again',
    setup: 'Every January you’re broke. December’s gifts bring an overdraft in January. The overdraft brings a careful February. The careful February brings a normal March. Then it’s December again.',
    wheels: ['December gifts', 'January overdraft', 'Careful February', 'Normal March'],
    belts: [{ more: 'More spent on gifts brings', up: 'more overdraft', down: 'less overdraft', less: false }, { more: 'More overdraft brings', up: 'more care in February', down: 'less care in February', less: false }, { more: 'More care in February brings', up: 'a more normal March', down: 'a less normal March', less: false }, { more: 'A normal March brings', up: 'more December gifts', down: 'fewer December gifts', less: false }],
    ask: 'What starts it again each year?', choices: ['The overdraft', 'The careful months', 'Something outside it'],
    after: 'This is a chain that repeats because December does. Nothing in it causes the next December, so there’s no circle to break, only a date to prepare for. Divide last year’s gift spending by twelve, and you have an amount to put aside each month.' },
  { id: 'replies', mode: 'belts', topic: 'Friends', name: 'Slower and slower', closes: true,
    setup: 'You and Ravi are drifting apart. When his replies get slower, you write less. When you write more, he feels you’re interested. The more interested you seem, the less he delays.',
    wheels: ['Ravi’s delays', 'How often you write', 'How interested you seem'],
    belts: [{ more: 'More delay brings', up: 'more writing from you', down: 'less writing from you', less: true }, { more: 'More writing brings', up: 'a stronger sense you’re interested', down: 'a weaker sense you’re interested', less: false }, { more: 'More sense you’re interested brings', up: 'more delay', down: 'less delay', less: true }],
    ask: 'Who started it?', choices: ['You did', 'Ravi did', 'Can’t tell'],
    after: 'Each of you can truthfully say, “I’m only responding.” The map can’t say who began, and you don’t need to know. Your link is the one you can reach: write at your usual pace for three weeks, whatever the delay. What Ravi thinks is your guess, so treat it as one.' },
  { id: 'shelves', mode: 'belts', topic: 'News', name: 'Empty shelves', closes: true,
    setup: 'A rumor says rice is running out. More worry brings more buying. More buying brings emptier shelves. Emptier shelves bring more photos of them. More photos bring more worry.',
    wheels: ['Worry', 'Buying extra', 'Empty shelves', 'Photos of shelves'],
    belts: [{ more: 'More worry brings', up: 'more buying', down: 'less buying', less: false }, { more: 'More buying brings', up: 'more empty shelves', down: 'fewer empty shelves', less: false }, { more: 'More empty shelves bring', up: 'more photos', down: 'fewer photos', less: false }, { more: 'More photos bring', up: 'more worry', down: 'less worry', less: false }],
    ask: 'How does it end?', choices: ['It grows forever', 'It hits a limit', 'It settles by itself'],
    after: 'Cupboards fill and money runs out, so buying can’t climb forever. The shelves can empty even when there was plenty of rice, which means an empty shelf doesn’t prove the rumor. A limit per customer might slow it. So might photos of full shelves. This map can’t tell you which works better.' },
  { id: 'running', mode: 'belts', topic: 'Health habits', name: 'Two good weeks, one bad one', closes: true,
    setup: 'You run a lot, then ache, then stop, and it starts again. More running brings more aches, but about two weeks later. More aches bring less running.',
    wheels: ['Running', 'Aches'],
    belts: [{ more: 'More running brings', up: 'more aches', down: 'fewer aches', less: false, slow: true }, { more: 'More aches bring', up: 'more running', down: 'less running', less: true }],
    ask: 'Will this settle smoothly?', choices: ['Yes', 'No, it’ll swing', 'It’ll keep growing'],
    after: 'It pushes back, but late. You’re still adding runs while the aches from two weeks ago are on their way. So today’s comfort is a poor guide. Set next week’s running from a plan, not from how you feel. If pain is sharp or doesn’t ease, see a professional.' },
  { id: 'app', mode: 'belts', topic: 'Money', name: 'Not opening the app', closes: true,
    setup: 'You never know what’s in your account. More dread means you avoid the banking app more. Avoiding it more brings more surprise fees. More fees bring more of the thought “I’m hopeless with money.” More of that thought brings more dread.',
    wheels: ['Dread', 'Avoiding the app', 'Surprise fees', '“I’m hopeless”'],
    belts: [{ more: 'More dread brings', up: 'more avoiding', down: 'less avoiding', less: false }, { more: 'More avoiding brings', up: 'more fees', down: 'fewer fees', less: false }, { more: 'More fees bring', up: 'more “I’m hopeless”', down: 'less “I’m hopeless”', less: false }, { more: 'More “I’m hopeless” brings', up: 'more dread', down: 'less dread', less: false }],
    ask: 'Which would you go for first?', choices: ['The dread', 'Avoiding the app', 'The fees', 'The thought'],
    after: 'There’s no single right place to start. The thought is hard to argue with. Avoiding the app is easier to reach: open it for two minutes every Friday, with a friend on the phone. A low-balance alert could take the surprise out of the fees. Pick one, so you’ll know which one helped.' },
  { id: 'reading', mode: 'belts', topic: 'Family', name: 'A circle worth keeping', closes: true, down: true,
    setup: 'Bedtime reading has gone well for months. The more your child picks the book, the more you both enjoy it. More enjoyment means you protect the time more. More protected time brings more reading, and with it more picking. A new baby arrives in May.',
    wheels: ['Your child picks', 'You both enjoy it', 'You protect the time', 'You read more often'],
    belts: [{ more: 'More picking brings', up: 'more enjoyment', down: 'less enjoyment', less: false }, { more: 'More enjoyment brings', up: 'more protected time', down: 'less protected time', less: false }, { more: 'More protected time brings', up: 'more reading', down: 'less reading', less: false }, { more: 'More reading brings', up: 'more picking', down: 'less picking', less: false }],
    ask: 'Which part will the baby hit first?', choices: ['The picking', 'The enjoyment', 'The protected time', 'How often you read'],
    after: 'Circles that feed themselves run both ways. The one that built this habit could take it apart just as steadily. Protected time looks most exposed to a new baby. A small guard could be ten minutes instead of thirty, or another adult reading twice a week. Choose it before May.' },
  { id: 'homework', mode: 'days', topic: 'Family', name: 'The homework row', pattern: 'Homework ends in a row',
    setup: 'You think it goes wrong because the work is too hard, so you step in. Here are five evenings.',
    days: [
      { label: 'Monday', text: 'Started at 8, both hungry. Fractions. I took over the pencil. Row.', happened: true },
      { label: 'Tuesday', text: 'Snack first, started at 5. Fractions again. No row.', happened: false },
      { label: 'Wednesday', text: 'Started at 7:45, straight after practice. Easy spelling. Row.', happened: true },
      { label: 'Thursday', text: 'Practice ran late, started at 8:15. I took over again. Row.', happened: true },
      { label: 'Sunday', text: 'Started at 10 in the morning. I took over twice. No row.', happened: false }],
    pieces: ['The work is hard', 'I take over', 'They stop trying', 'We both get cross'],
    after: 'You took over on two of the three bad evenings, and also on calm Sunday. The fractions were there on calm Tuesday. What the three rows share is a late start, and neither calm day had one. Being hungry or tired could be behind that. An early start with a snack, on two evenings next week, would tell you more than another talk about fractions.' },
];
