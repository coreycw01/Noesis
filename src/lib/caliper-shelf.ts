import type { Side } from './caliper-round';

/**
 * Words for someone with nothing of their own to measure. Every person and
 * figure is made up. They come from docs/thinking-games/step-4-rounds.md.
 *
 * `reads` is how we would read the wording, word for word, and is only given
 * where the words settle it. There is never an answer for what the player
 * should think: that is theirs.
 */
export interface CaliperShelfRound {
  id: string; topic: string; word: string; wording: string;
  cases: { text: string; reads?: Side }[];
  after: string;
}

export const CALIPER_SHELF: readonly CaliperShelfRound[] = [
  { id: 'friend', topic: 'Friends', word: 'a good friend', wording: 'someone who is loyal, honest, and always there when you need them', cases: [
    { text: 'She moved abroad and calls twice a year. She flew back for your mother’s funeral.' },
    { text: 'He sees you every day at the gym and has never heard a problem of yours.' },
    { text: 'She told you a hard truth about your partner.' },
    { text: 'He lied to your boss to cover for you.', reads: 'out' },
    { text: 'She lends you money and gossips about you.', reads: 'out' },
  ], after: 'If you counted the friend abroad, “always” was never true of your own example. The lie to your boss pulls “loyal” and “honest” apart. How you sorted it shows which word wins when they clash.' },
  { id: 'rich', topic: 'Money', word: 'rich', wording: 'having enough money to never worry about it', cases: [
    { text: 'Someone earns a huge salary and worries every night.', reads: 'out' },
    { text: 'Someone lives on a small pension without a care.', reads: 'in' },
    { text: 'Someone owns land worth two million and can’t pay the electric bill.' },
    { text: 'A student never checks the balance.' },
    { text: 'Someone has ten years of expenses saved and worries a little.', reads: 'out' },
  ], after: 'The wording measures worry, not money. If you called the big earner rich and the pensioner not, you were sorting by money. Pick the one you meant.' },
  { id: 'lazy', topic: 'Work', word: 'a lazy coworker', wording: 'one who does less than the rest', cases: [
    { text: 'She works half the week.', reads: 'in' },
    { text: 'He started on Monday.', reads: 'in' },
    { text: 'She finishes by two and reads the news.' },
    { text: 'He does plenty, but leaves every unpleasant job to others.' },
    { text: 'She is slow because of an injury.', reads: 'in' },
  ], after: 'Adding “than they could” clears three of these for most people. It says nothing clear about the one who dodges unpleasant jobs. That may mean your word for him is “selfish”.' },
  { id: 'healthy', topic: 'Health', word: 'healthy eating', wording: 'no processed food, no sugar and no snacks', cases: [
    { text: 'Plain yogurt.', reads: 'out' },
    { text: 'An apple.', reads: 'out' },
    { text: 'A handful of nuts at four.', reads: 'out' },
    { text: 'Home-made fried chicken every night.', reads: 'in' },
    { text: 'One slice of birthday cake a year.', reads: 'out' },
  ], after: 'Yogurt is processed, apples contain sugar and nuts at four are a snack. A list of bans often stands in for a reason. What were the three bans for?' },
  { id: 'helping', topic: 'Family', word: 'helping my grown son', wording: 'doing something for him that he wants done', cases: [
    { text: 'You pay his late bill and don’t tell him.', reads: 'edge' },
    { text: 'You book the dentist after he asks twice.', reads: 'in' },
    { text: 'You rewrite his job application while he watches.', reads: 'edge' },
    { text: 'You clean his flat as a surprise.', reads: 'edge' },
    { text: 'You drive him because he’s too proud to ask.', reads: 'edge' },
  ], after: 'The wording depends on what he wants, and most of these don’t say. The useful find is which ones you decided without knowing.' },
  { id: 'surging', topic: 'News', word: 'break-ins are surging', wording: 'break-ins went up by at least half in a year', cases: [
    { text: 'North: from 4 to 6.', reads: 'in' },
    { text: 'East: from 200 to 210.', reads: 'out' },
    { text: 'South: from 60 to 85, after 90 the year before.', reads: 'out' },
    { text: 'West: from 100 to 160.', reads: 'in' },
    { text: 'Center: no figures, but residents say it feels worse.', reads: 'edge' },
  ], after: 'The figures are fixed and the cutoff is yours. A percentage alone makes 2 more break-ins a surge. Would you accept your rule if it favored the headline you dislike?' },
  { id: 'urgent', topic: 'Work', word: 'an urgent request', wording: 'one that can’t wait', cases: [
    { text: 'A client’s demo fails in one hour.', reads: 'in' },
    { text: 'Your boss is curious about a figure.' },
    { text: 'An invoice is due next month. The only person who can approve it leaves tonight.' },
    { text: 'A colleague is upset and wants to talk now.' },
    { text: 'An email is marked URGENT, with no deadline.', reads: 'edge' },
  ], after: '“Can’t wait” leaves out who loses something and what. Try finishing “If this waits until tomorrow, ___ loses ___” for each one. The ones you can’t finish are the ones to ask about.' },
  { id: 'apology', topic: 'Friends', word: 'an apology', wording: 'saying sorry', cases: [
    { text: '“I’m sorry you feel that way.”', reads: 'in' },
    { text: 'He never says it, but admits the fault and repairs the damage.', reads: 'out' },
    { text: 'She says sorry every week and does it again.', reads: 'in' },
    { text: '“I was wrong to read your messages.”', reads: 'out' },
    { text: 'A card says sorry, written by someone else.' },
  ], after: 'If you kept “sorry you feel that way” out and let “I was wrong” in, the word “sorry” isn’t the core of what you mean. What is?' },
  { id: 'split', topic: 'Money', word: 'a fair split of the rent', wording: 'an equal split', cases: [
    { text: 'You earn 3,000, your flatmate earns 1,500, and you each pay 600.', reads: 'in' },
    { text: 'You earn twice as much, so you pay 800 and they pay 400.', reads: 'out' },
    { text: 'The big room costs 700 and the small one 500.', reads: 'out' },
    { text: 'Whoever found the flat pays 100 less.', reads: 'out' },
    { text: 'You pay the same, but one of you does all the cleaning.', reads: 'in' },
  ], after: '“Equal” can mean equal amounts or equal strain. At 600 each, rent takes a fifth of one income and two fifths of the other. Would you choose the same meaning if you earned 1,500?' },
  { id: 'rest', topic: 'Health', word: 'rest', wording: 'doing nothing', cases: [
    { text: 'Two hours of scrolling.' },
    { text: 'A hard hike you loved.', reads: 'out' },
    { text: 'A nap that leaves you foggy.', reads: 'in' },
    { text: 'An afternoon in the garden.', reads: 'out' },
    { text: 'Sleeping in and waking up clear.', reads: 'in' },
  ], after: 'Someone else might say rest is “anything that leaves me with more energy than before”. That lets the hike in and keeps the foggy nap out. Can rest fail and still be rest?' },
];
