/**
 * Made-up rounds for the Scale. Every size is given, so whether something fits
 * can be checked by adding up, and the ways that fit can be counted.
 *
 * There is no best answer in any of them. The rule says what a workable option
 * must do, never which workable option is worth more.
 */
export interface ScaleShelfUse {
  id: string; text: string;
  /** The sizes it can come in, smallest first. */
  sizes: readonly number[];
}
export interface ScaleShelfRound {
  id: string; topic: string; name: string; setup: string;
  amount: number; unit: string;
  /** Only one thing can be picked, whatever its size. */
  one?: boolean;
  uses: readonly ScaleShelfUse[];
  /** What the person in the story means to do. */
  plan: readonly (readonly [string, number])[];
  must: string;
  /** What must be on the pan, and how much of it. */
  needs?: readonly (readonly [string, number])[];
  /** What can't be on the pan at all. */
  bars?: readonly string[];
  /** Said when an option breaks the rule. */
  broken: string;
  /** Someone else it costs. */
  pays: string;
  after: string;
}

export const SCALE_SHELF: readonly ScaleShelfRound[] = [
  { id: 'hours', topic: 'Work', name: 'Two free hours', amount: 2, unit: 'hours',
    setup: 'You have two free hours tonight, and you plan to spend both catching up on work. The invoice takes half an hour. The rest of the backlog takes an hour and a half.',
    uses: [{ id: 'invoice', text: 'Send the invoice', sizes: [.5] }, { id: 'backlog', text: 'The rest of the backlog', sizes: [1.5] }, { id: 'dinner', text: 'Dinner with a friend', sizes: [1.5] }, { id: 'rest', text: 'Lie down and do nothing', sizes: [.5, 1] }],
    plan: [['invoice', .5], ['backlog', 1.5]], must: 'The invoice has to go out tonight', needs: [['invoice', .5]], broken: 'The invoice isn’t on the pan, so it wouldn’t go out tonight.',
    pays: 'Your friend, who hears “maybe next week” again, or whoever is waiting on the backlog.',
    after: '“Catching up on work” was really two things, and only one of them had to happen tonight. Splitting the plan is often where the other option was hiding.' },
  { id: 'sixty', topic: 'Money', name: 'Sixty dollars', amount: 60, unit: '$',
    setup: 'You have $60 until payday on Monday. A concert ticket is $45, and you’d put $10 toward your sister’s present. There’s no food in the house, and a weekend’s groceries cost $30.',
    uses: [{ id: 'ticket', text: 'The concert ticket', sizes: [45] }, { id: 'food', text: 'Groceries for the weekend', sizes: [30] }, { id: 'gift', text: 'Your sister’s present', sizes: [10, 25] }, { id: 'takeaway', text: 'One takeaway with a friend', sizes: [20] }],
    plan: [['ticket', 45], ['gift', 10]], must: 'You need groceries before Monday', needs: [['food', 30]], broken: 'There are no groceries on the pan.',
    pays: 'Your sister, if her present shrinks, or the friend you’d said you would go to the concert with.',
    after: 'The ticket and the groceries come to $75, so they can’t both fit. The first plan never said so. It looked fine because the groceries weren’t in the picture.' },
  { id: 'saturday', topic: 'Family', name: 'Saturday, six hours', amount: 6, unit: 'hours',
    setup: 'You have six hours on Saturday. You mean to drive to your parents and back, with a proper visit. That takes four. Then you’d fix the fence, which takes two. Your daughter’s match is two hours, and you promised to be there.',
    uses: [{ id: 'parents', text: 'Visit your parents', sizes: [4] }, { id: 'match', text: 'Your daughter’s match', sizes: [2] }, { id: 'fence', text: 'Fix the fence', sizes: [2] }, { id: 'call', text: 'A long call with your parents', sizes: [1] }, { id: 'nap', text: 'A nap', sizes: [1] }],
    plan: [['parents', 4], ['fence', 2]], must: 'You promised to be at the match', needs: [['match', 2]], broken: 'The match isn’t on the pan.',
    pays: 'Your parents, if the visit turns into a call, or the neighbour who shares the fence.',
    after: 'The visit still fits beside the match. It’s the fence that doesn’t fit with both. A smaller version, like a long call, is a different thing from a visit, and only you know if it would do.' },
  { id: 'yes', topic: 'Community', name: 'Only one yes', amount: 1, unit: '', one: true,
    setup: 'You have room for one new thing this term, and you’re about to say yes to the school fair, which meets every Tuesday. The reading group is the first Tuesday of each month. The street committee meets on Thursdays. You take your son to his lesson every Tuesday.',
    uses: [{ id: 'fair', text: 'Run the school fair', sizes: [1] }, { id: 'reading', text: 'Join the reading group', sizes: [1] }, { id: 'street', text: 'Join the street committee', sizes: [1] }, { id: 'no', text: 'Say no to all of them for now', sizes: [1] }],
    plan: [['fair', 1]], must: 'You need every Tuesday free for his lesson', bars: ['fair', 'reading'], broken: 'That one meets on a Tuesday.',
    pays: 'Whoever is left running the fair, and your family on the evenings you’re out.',
    after: 'Even one Tuesday a month breaks “every Tuesday”. If you were tempted to bend that, the limit may be softer than you wrote. “Not now” was an option too, and it’s easy to forget to put it on the shelf.' },
  { id: 'meeting', topic: 'Work', name: 'Forty-five minutes', amount: 45, unit: 'minutes',
    setup: 'Your team meets for 45 minutes. You plan 30 minutes of updates and 15 of questions. The venue has to be chosen today, and last time a choice like that took 20 minutes.',
    uses: [{ id: 'updates', text: 'Everyone’s updates', sizes: [10, 30] }, { id: 'questions', text: 'Open questions', sizes: [5, 15] }, { id: 'venue', text: 'Choose the venue', sizes: [20] }, { id: 'early', text: 'Finish early', sizes: [10] }],
    plan: [['updates', 30], ['questions', 15]], must: 'The venue has to be chosen today', needs: [['venue', 20]], broken: 'Nobody has time to choose the venue.',
    pays: 'Anyone whose update gets cut, and whoever has to explain a rushed choice of venue.',
    after: 'Full updates and the choice come to 50 minutes, so something has to shrink. Twenty minutes is a guess from one meeting. If you’re not sure of it, leave some room on the pan.' },
  { id: 'savings', topic: 'Money', name: 'Twelve hundred saved', amount: 1200, unit: '$',
    setup: 'You’ve saved $1,200. You want the trip for $500 and the laptop for $600. The car needs a $700 repair, and it’s how you get to work.',
    uses: [{ id: 'trip', text: 'The trip', sizes: [500] }, { id: 'laptop', text: 'The new laptop', sizes: [600] }, { id: 'car', text: 'Repair the car', sizes: [700] }, { id: 'cushion', text: 'Leave it in savings', sizes: [200, 500] }],
    plan: [['trip', 500], ['laptop', 600]], must: 'The car has to run on Monday', needs: [['car', 700]], broken: 'The car isn’t repaired.',
    pays: 'Whoever was coming on the trip, or you in three months, if the savings are gone and something else breaks.',
    after: 'Once the car is on the pan, $500 is left. The trip and the savings want the same $500. The laptop no longer fits at all. The repair took that choice, and you didn’t.' },
  { id: 'exam', topic: 'Study', name: 'Five evenings', amount: 5, unit: 'evenings',
    setup: 'There are five evenings before your exam. You plan three on the topics you like and two on the ones you don’t. Your teacher says to sit one whole practice paper first, which takes an evening. A close friend’s birthday is on one of the five.',
    uses: [{ id: 'like', text: 'Topics you like', sizes: [1, 2, 3] }, { id: 'dread', text: 'Topics you don’t', sizes: [1, 2] }, { id: 'paper', text: 'A whole practice paper', sizes: [1] }, { id: 'birthday', text: 'The birthday', sizes: [1] }],
    plan: [['like', 3], ['dread', 2]], must: 'You’ve decided to sit one whole practice paper', needs: [['paper', 1]], broken: 'There’s no evening for the practice paper.',
    pays: 'Your friend, if you miss the birthday.',
    after: 'With the paper and the birthday on, three evenings are left to split. The scale can tell you they fit. It can’t tell you what an evening with your friend is worth in marks, because that isn’t a sum.' },
  { id: 'balcony', topic: 'Home', name: 'Six square metres', amount: 6, unit: 'square metres',
    setup: 'Your balcony is six square metres. You plan a table for four, which takes four, and planters, which take two. The door opens outward and needs one square metre clear.',
    uses: [{ id: 'table', text: 'A table for four', sizes: [4] }, { id: 'small', text: 'A table for two', sizes: [2] }, { id: 'planters', text: 'Planters', sizes: [1, 2] }, { id: 'bike', text: 'The bike', sizes: [2] }, { id: 'door', text: 'Room for the door', sizes: [1] }],
    plan: [['table', 4], ['planters', 2]], must: 'The door has to open', needs: [['door', 1]], broken: 'There’s no room for the door to open.',
    pays: 'Whoever carries the bike up and down the stairs if it can’t live out here.',
    after: 'The big table still fits, if the planters shrink. An empty square metre was doing a job. Things that look like nothing, such as free space or a gap in the day, are easy to leave out.' },
  { id: 'helpers', topic: 'Community', name: 'Four helpers', amount: 4, unit: 'helpers',
    setup: 'Four people offered to help at Saturday’s lunch. You’d put one in the kitchen, one on the door, and two on clean-up. The hall won’t let anyone work in the kitchen alone. One guest needs a lift, which takes a helper with a car.',
    uses: [{ id: 'kitchen', text: 'The kitchen', sizes: [1, 2] }, { id: 'greet', text: 'The door', sizes: [1] }, { id: 'clean', text: 'Clean-up', sizes: [1, 2] }, { id: 'lift', text: 'A lift for the guest', sizes: [1] }],
    plan: [['kitchen', 1], ['greet', 1], ['clean', 2]], must: 'Two people in the kitchen', needs: [['kitchen', 2]], broken: 'Someone would be in the kitchen alone.',
    pays: 'The guest with no lift, or the one helper left with all the clean-up.',
    after: 'With two in the kitchen, two are left for three jobs, so one job has nobody. That’s worth knowing now, while you can still ask a fifth person. Getting more of the thing you’re short of is an option too.' },
];
