import type { Rung } from './ladder-round';

/**
 * Rounds for someone with nothing of their own to bring. Every person and
 * figure is made up. They come from docs/thinking-games/step-4-rounds.md.
 *
 * `place` is where we would put a note; `cut` is one that carries both a thing
 * you could record and a thing you supplied. `after` is said only once the
 * player has finished, and it never claims to know the cause.
 */
export interface ShelfRound {
  id: string; topic: string; reading: string;
  notes: { text: string; place: Rung | 'cut' }[];
  after: string;
}

export const LADDER_SHELF: readonly ShelfRound[] = [
  { id: 'invitations', topic: 'Friends', reading: 'Mia is avoiding me.', notes: [
    { text: 'She turned down two invitations.', place: 'saw' },
    { text: 'She posted a photo with other friends on Saturday.', place: 'saw' },
    { text: 'She’s been cold lately.', place: 'added' },
    { text: 'She didn’t reply to my joke.', place: 'saw' },
  ], after: 'Three of these could be recorded. “Cold” is a reading of them. The cause isn’t known. What she does when you offer a day of her choosing would tell you more.' },
  { id: 'proposal', topic: 'Work', reading: 'The client hates our proposal.', notes: [
    { text: 'Omar says the client “wasn’t thrilled”.', place: 'saw' },
    { text: 'The client asked for a second meeting.', place: 'saw' },
    { text: 'The client’s email said “thanks, reviewing”.', place: 'saw' },
  ], after: 'You saw Omar say it. You didn’t see the client’s reaction. A second meeting fits dislike, interest and routine alike. Ask Omar for the client’s exact words.' },
  { id: 'pillow', topic: 'Health', reading: 'The new pillow fixed my neck.', notes: [
    { text: 'My diary says “sore neck” from Monday to Thursday.', place: 'saw' },
    { text: 'The pillow arrived on Thursday night.', place: 'saw' },
    { text: 'My diary says “fine” from Friday to Sunday.', place: 'saw' },
  ], after: 'The soreness was felt, but the diary is there to read. All three facts fit the pillow, a weekend away from the desk, and a sore neck easing on its own. Keep the pillow through a working week. If the pain comes back, the pillow didn’t fix it.' },
  { id: 'door', topic: 'Family', reading: 'Dad is furious about dinner.', notes: [
    { text: 'He slammed the door.', place: 'cut' },
    { text: 'He said “I’m going out”.', place: 'saw' },
    { text: 'I had just said dinner would be late.', place: 'saw' },
  ], after: 'A microphone would catch a loud door. The anger is yours. The timing makes anger plausible, so don’t throw it out, but a draft or a hurry also makes a loud door.' },
  { id: 'clinic', topic: 'News', reading: 'The clinic’s new manager made waiting times worse.', notes: [
    { text: 'Average waits were 20 minutes in January, 28 in February and 35 in March.', place: 'saw' },
    { text: 'The manager started on March 1.', place: 'saw' },
    { text: 'A nearby clinic closed on February 10.', place: 'saw' },
  ], after: 'The February rise came before the manager did, so the manager can’t explain it. They might explain some of March. These facts don’t clear the manager or prove it was the closure.' },
  { id: 'till', topic: 'Money', reading: 'Kai is stealing from the café till.', notes: [
    { text: 'The till was 20 short on three Fridays.', place: 'saw' },
    { text: 'Kai worked all three of those Fridays.', place: 'saw' },
    { text: 'Kai works every Friday.', place: 'saw' },
    { text: 'One Saturday the till was 20 over.', place: 'saw' },
  ], after: 'Kai would have been there on those Fridays either way, so that fact can’t point at Kai. An extra 20 on a Saturday fits a counting mistake better than theft.' },
  { id: 'birthday', topic: 'Friends', reading: 'Jo forgot my birthday.', notes: [
    { text: 'It’s noon and there’s no message.', place: 'saw' },
    { text: 'Jo posted in the group chat at nine.', place: 'saw' },
    { text: 'Last year Jo’s message came at eight in the evening.', place: 'saw' },
  ], after: 'At noon, silence says little, because last year’s message came at eight. Later tonight it will say more. One past year is thin evidence, so it never becomes proof.' },
  { id: 'talk', topic: 'Work', reading: 'My presentation bombed.', notes: [
    { text: 'My hands shook.', place: 'felt' },
    { text: 'Three of the twelve people looked at their phones.', place: 'saw' },
    { text: 'Nobody asked a question.', place: 'saw' },
    { text: 'One person asked for the slides.', place: 'saw' },
    { text: 'I felt them lose interest.', place: 'cut' },
  ], after: 'Your hands are a fact about you, not the audience. “I felt them lose interest” is a feeling and a guess together. The room itself gave mixed signs. Ask someone who was there what the main point was.' },
  { id: 'brother', topic: 'Family', reading: 'My brother only calls when he wants something.', notes: [
    { text: 'Four of his last six calls asked for something: the car, a loan, a lift, help moving.', place: 'saw' },
    { text: 'One call was for my birthday.', place: 'saw' },
    { text: 'One call was just to chat.', place: 'saw' },
    { text: 'I haven’t called him at all.', place: 'saw' },
  ], after: '“Only” is false on your own list. “Mostly” holds. The list can’t say why, because you never called him, so every call needed him to have a reason to start it.' },
  { id: 'running', topic: 'Health', reading: 'I stopped running because I’m lazy.', notes: [
    { text: 'I ran three times a week until November 2.', place: 'saw' },
    { text: 'My running shoes split on November 1.', place: 'saw' },
    { text: 'It’s dark by half past four now, and I finish work at five.', place: 'saw' },
    { text: 'I’ve done two treadmill sessions since.', place: 'saw' },
  ], after: 'Two treadmill sessions sit badly with “lazy”. The shoes and the dark both fit the date, and both can be true at once. Fix one at a time and see what changes.' },
];
