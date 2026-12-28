/**
 * Rounds to practise on. Every plan and person is made up. Each step says what
 * it needs first, each warning says how long it leaves, and each backup says
 * how long it takes, what it stands in for and what it needs, so every result
 * can be checked by following the wires.
 */
export interface FuseShelfStep { id: string; text: string; needs: readonly string[] }
/** `left` and `takes` are in minutes. */
export interface FuseShelfSign { text: string; left: number }
export interface FuseShelfFix { text: string; takes: number; covers: readonly string[]; needs: readonly string[] }
export interface FuseShelfRound {
  id: string; topic: string; name: string; setup: string;
  steps: readonly FuseShelfStep[];
  snag: { step: string; text: string };
  /** The moment a backup has to be working by. */
  limit: string;
  signs: readonly FuseShelfSign[]; fixes: readonly FuseShelfFix[];
  after: string;
}
const HOUR = 60, DAY = 24 * HOUR;

export const FUSE_SHELF: readonly FuseShelfRound[] = [
  { id: 'visit', topic: 'Family', name: 'Saturday’s family visit',
    setup: 'You’ve borrowed a flat by the sea and your parents are coming for lunch. Dana has the only key.',
    steps: [{ id: 'key', text: 'Dana brings the spare key', needs: [] }, { id: 'open', text: 'Open the flat by one', needs: ['key'] }, { id: 'cook', text: 'Cook lunch there', needs: ['open'] }, { id: 'meet', text: 'Meet your parents off the train', needs: [] }, { id: 'eat', text: 'Everyone sits down to lunch', needs: ['cook', 'meet'] }],
    snag: { step: 'key', text: 'Dana is running late with the key.' }, limit: 'one o’clock',
    signs: [{ text: 'Dana isn’t at the door at one', left: 0 }, { text: 'I haven’t heard from Dana by noon', left: HOUR }, { text: 'Dana hasn’t set off by nine', left: 4 * HOUR }],
    fixes: [{ text: 'Fetch the cleaner’s key', takes: 45, covers: ['key'], needs: [] }, { text: 'Call a locksmith', takes: 2 * HOUR, covers: ['open'], needs: [] }, { text: 'Buy a picnic and eat by the station', takes: 30, covers: ['eat'], needs: ['meet'] }],
    after: 'By noon there’s still time to fetch the cleaner’s key, but not for a locksmith. The picnic saves lunch and leaves the flat shut, which may be all you need. Meeting the train never needed the key, so it stays lit all along.' },
  { id: 'login', topic: 'Work', name: 'One login',
    setup: 'A small website goes live on Friday. Only Ana can log in.',
    steps: [{ id: 'login', text: 'Ana logs in', needs: [] }, { id: 'photos', text: 'The photos arrive', needs: [] }, { id: 'words', text: 'Put the words up', needs: ['login'] }, { id: 'pics', text: 'Put the photos up', needs: ['login', 'photos'] }, { id: 'test', text: 'Test every page', needs: ['words', 'pics'] }, { id: 'live', text: 'The site goes live', needs: ['test'] }],
    snag: { step: 'login', text: 'Ana is ill, and nobody else can log in.' }, limit: 'Friday morning',
    signs: [{ text: 'Ana isn’t at her desk on Friday morning', left: 0 }, { text: 'Ana calls in sick on Thursday morning', left: DAY }, { text: 'On Monday’s practice run, only Ana can get in', left: 4 * DAY }],
    fixes: [{ text: 'Have Sam put the words and photos up', takes: 2 * HOUR, covers: ['words', 'pics'], needs: ['login'] }, { text: 'Ask the web host for a second login', takes: 2 * DAY, covers: ['login'], needs: [] }, { text: 'Tell everyone the new date', takes: 30, covers: [], needs: [] }],
    after: 'Four of the other five steps hang off one login. Sam can’t help, because Sam needs the login too. The second login takes two days, so only Monday’s warning leaves time for it. A sign you go looking for can come earlier than one that happens to you.' },
  { id: 'trip', topic: 'Friends', name: 'The July house',
    setup: 'Six friends want to share a house in July. It has to be booked by June 1.',
    steps: [{ id: 'dates', text: 'Everyone agrees the dates', needs: [] }, { id: 'pay', text: 'Everyone pays a share', needs: ['dates'] }, { id: 'book', text: 'Book the house', needs: ['dates', 'pay'] }, { id: 'trains', text: 'Buy the train tickets', needs: ['dates'] }, { id: 'games', text: 'Find the box of games', needs: [] }, { id: 'go', text: 'Six friends, one house', needs: ['book', 'trains'] }],
    snag: { step: 'dates', text: 'The dates keep moving.' }, limit: 'June 1',
    signs: [{ text: 'The house has gone', left: 0 }, { text: 'Two people still haven’t paid on May 25', left: 7 * DAY }, { text: 'No dates are agreed by April 1', left: 61 * DAY }],
    fixes: [{ text: 'Chase the two who haven’t paid', takes: 3 * DAY, covers: ['pay'], needs: ['dates'] }, { text: 'Look for a different house', takes: 5 * DAY, covers: ['book'], needs: ['dates', 'pay'] }, { text: 'Fix dates with whoever can come', takes: 14 * DAY, covers: ['dates'], needs: [] }],
    after: 'Late payment looks like the problem, but nobody can pay for dates that keep moving. Two of the backups need the very thing that failed. The April sign comes first and leaves the most room. The price is that some friends may miss out.' },
  { id: 'talk', topic: 'Work', name: 'Thursday’s talk',
    setup: 'You’re giving a talk at ten in a room you’ve never used. Your slides are saved online.',
    steps: [{ id: 'slides', text: 'Finish the slides', needs: [] }, { id: 'wifi', text: 'The room’s wifi works', needs: [] }, { id: 'load', text: 'Load the slides on the screen', needs: ['slides', 'wifi'] }, { id: 'story', text: 'Practise the opening story', needs: [] }, { id: 'show', text: 'Give the talk with slides', needs: ['load', 'story'] }],
    snag: { step: 'wifi', text: 'The wifi in the room is down.' }, limit: 'ten o’clock',
    signs: [{ text: 'The page won’t load at ten', left: 0 }, { text: 'I try it at 9:40 and nothing loads', left: 20 }, { text: 'On Monday I ask, and they say it’s patchy', left: 3 * DAY }],
    fixes: [{ text: 'Use your phone’s connection', takes: 5, covers: ['wifi'], needs: [] }, { text: 'Open the copy saved online', takes: 2, covers: ['load'], needs: ['slides', 'wifi'] }, { text: 'Bring the slides on a memory stick', takes: HOUR, covers: ['load'], needs: ['slides'] }],
    after: 'A copy saved online feels like a backup, but it runs through the same wifi. The memory stick needs an hour the night before. The phone needs five minutes, if you arrive early enough to find out.' },
  { id: 'party', topic: 'Friends', name: 'The garden party',
    setup: 'Thirty people are coming to a garden party at seven.',
    steps: [{ id: 'invite', text: 'Send the invitations', needs: [] }, { id: 'guests', text: 'Guests arrive', needs: ['invite'] }, { id: 'food', text: 'The food is ready', needs: [] }, { id: 'lights', text: 'Hang the string lights', needs: [] }, { id: 'eat', text: 'Everyone eats outside at seven', needs: ['guests', 'food'] }],
    snag: { step: 'lights', text: 'The string lights don’t work.' }, limit: 'seven o’clock',
    signs: [{ text: 'It’s seven and they won’t come on', left: 0 }, { text: 'I test them at five and nothing happens', left: 2 * HOUR }],
    fixes: [{ text: 'Do nothing, and enjoy the evening', takes: 0, covers: [], needs: [] }, { text: 'Drive across town for new ones', takes: 90, covers: ['lights'], needs: [] }, { text: 'Borrow lanterns from next door', takes: 15, covers: ['lights'], needs: [] }],
    after: 'Nothing else runs through the lights, so nothing else goes dark. Not every snag is worth a backup. Doing nothing is a fair answer here, and so are the lanterns. Driving across town would work too, but it uses up 90 of your last 120 minutes.' },
  { id: 'runs', topic: 'Health habits', name: 'Tomorrow’s run',
    setup: 'You mean to run before work tomorrow. It will be the third run this week.',
    steps: [{ id: 'bed', text: 'In bed by half past ten', needs: [] }, { id: 'up', text: 'Up at half past six', needs: ['bed'] }, { id: 'kit', text: 'Running kit by the door', needs: [] }, { id: 'run', text: 'Go for the run', needs: ['up', 'kit'] }, { id: 'three', text: 'Three runs this week', needs: ['run'] }],
    snag: { step: 'bed', text: 'You’re still up at midnight.' }, limit: 'half past five tomorrow evening',
    signs: [{ text: 'I wake at half past eight and the morning’s gone', left: 9 * HOUR }, { text: 'It’s half past ten and I’m not in bed', left: 19 * HOUR }],
    fixes: [{ text: 'Go after work instead', takes: HOUR, covers: ['run'], needs: ['kit'] }, { text: 'Give up on this week', takes: 0, covers: [], needs: [] }, { text: 'Set a second alarm for half past six', takes: 5, covers: ['up'], needs: ['bed'] }],
    after: 'Running after work doesn’t need the morning at all, so even a late sign leaves time. That’s what makes it a good backup. A second alarm rings on time, but on this board getting up depends on the early night, so it goes out with the same fuse.' },
  { id: 'wednesdays', topic: 'Family', name: 'Grandparents on Wednesdays',
    setup: 'Your parents collect the children every Wednesday, so you’ve taken on a regular meeting.',
    steps: [{ id: 'collect', text: 'Your parents collect the children', needs: [] }, { id: 'tea', text: 'The children are home and fed', needs: ['collect'] }, { id: 'meeting', text: 'You run the three o’clock meeting', needs: ['collect'] }, { id: 'notes', text: 'The client gets notes that evening', needs: ['meeting'] }, { id: 'bins', text: 'Put the bins out', needs: [] }],
    snag: { step: 'collect', text: 'Your parents are away for two weeks.' }, limit: 'three o’clock on Wednesday',
    signs: [{ text: 'The school rings: nobody’s at the gate', left: 0 }, { text: 'They mention on Monday that they’re off tomorrow', left: 2 * DAY }, { text: 'They look at flights over Sunday lunch, ten days before', left: 10 * DAY }],
    fixes: [{ text: 'Book two weeks of after-school club', takes: 7 * DAY, covers: ['collect'], needs: [] }, { text: 'Move the meeting to Thursday', takes: DAY, covers: ['meeting'], needs: [] }, { text: 'Ask a neighbor to collect them', takes: 3 * HOUR, covers: ['collect'], needs: [] }],
    after: 'Moving the meeting saves the work and leaves the children at the gate. The club needs a week’s notice, so it only works if you catch the flights over lunch. It worked so well before that the whole day came to depend on it. It’s worth asking whether your parents could stop without a crisis.' },
  { id: 'flood', topic: 'News', name: 'The flood warning',
    setup: 'A town by a river has an electric gauge that sends out a flood warning.',
    steps: [{ id: 'mains', text: 'The power stays on', needs: [] }, { id: 'gauge', text: 'The gauge reads the river', needs: ['mains'] }, { id: 'warn', text: 'The warning goes out', needs: ['gauge'] }, { id: 'road', text: 'The river road is closed', needs: ['warn'] }, { id: 'bags', text: 'Sandbags are filled', needs: [] }, { id: 'doors', text: 'Sandbags reach the right doors', needs: ['warn', 'bags'] }],
    snag: { step: 'mains', text: 'The storm cuts the power.' }, limit: 'the water reaches the road',
    signs: [{ text: 'There’s water on the road', left: 0 }, { text: 'The street lights go out', left: HOUR }, { text: 'A big storm is forecast two days ahead', left: 2 * DAY }],
    fixes: [{ text: 'Fit a second gauge on the same power line', takes: DAY, covers: ['gauge'], needs: ['mains'] }, { text: 'Send the warning by text as well', takes: 10, covers: ['warn'], needs: ['gauge'] }, { text: 'Have someone read a painted post and ring in', takes: 30, covers: ['gauge'], needs: [] }],
    after: 'Storms bring floods and cut the power, so the gauge fails just when it’s needed. A second gauge on the same line fails with it. The person with a painted post runs on nothing the storm can switch off, though they’d need a safe place to stand.' },
  { id: 'rent', topic: 'Money', name: 'The rent on the first',
    setup: 'You work for yourself. One client’s payment covers next month’s rent.',
    steps: [{ id: 'paid', text: 'The client pays by the 25th', needs: [] }, { id: 'phone', text: 'The phone bill goes out on the 20th', needs: [] }, { id: 'rent', text: 'The rent goes out on the 1st', needs: ['paid'] }, { id: 'save', text: 'Some goes into savings', needs: ['paid'] }],
    snag: { step: 'paid', text: 'The client pays three weeks late.' }, limit: 'the 1st',
    signs: [{ text: 'The bank refuses the rent payment', left: 0 }, { text: 'Nothing has come in by the 26th', left: 5 * DAY }, { text: 'The client hasn’t confirmed the invoice by the 10th', left: 21 * DAY }],
    fixes: [{ text: 'Send another reminder and hope', takes: 5, covers: [], needs: [] }, { text: 'Pay the rent from what this client owes you', takes: 5, covers: ['rent'], needs: ['paid'] }, { text: 'Move a month’s rent across from savings', takes: DAY, covers: ['rent'], needs: [] }],
    after: 'A reminder is worth sending, but it doesn’t pay the rent. Moving money from savings does, as long as there’s a month’s rent in there. Nothing goes into savings this month either way, and it’s better to know that now.' },
];
