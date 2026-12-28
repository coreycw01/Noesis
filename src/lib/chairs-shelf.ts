/**
 * Rounds for someone with nothing of their own to bring. Every person here is
 * made up, and so is every reply. They come from docs/thinking-games/step-4-rounds.md.
 *
 * In a made-up round you hear the other person by asking: each question gets the
 * reply that question would earn. `after` is said only once the round is done.
 */
export interface ChairsShelfRound {
  id: string; topic: string; who: string; matter: string; side: string;
  asks: { ask: string; reply: string }[];
  /** What they have already said, when there is nothing left to ask. */
  said?: string[];
  after: string;
}

export const CHAIRS_SHELF: readonly ChairsShelfRound[] = [
  { id: 'music', topic: 'Friends', who: 'Lena', matter: 'Your roommate wants no music after nine', side: 'I should be able to play it until eleven.', asks: [
    { ask: 'Is it because you hate my music?', reply: 'No.' },
    { ask: 'What are your evenings like after nine?', reply: 'I start at the bakery at four. I’m in bed by nine, and I lie there waiting for it to stop.' },
    { ask: 'Can’t you just wear earplugs?', reply: 'Then I’d miss my alarm. I’ve told you that.' },
  ], after: 'Her reason is sleep before an early shift. Only the open question gets all of it. The first one tests your guess and stops there. The third is an argument with a question mark, though it turns up a useful fact.' },
  { id: 'chores', topic: 'Home', who: 'Sam', matter: 'How you two divide the chores', side: 'I already do half, so the split is fair.', asks: [
    { ask: 'Do you want me to do more of them?', reply: 'Not really. It isn’t the number.' },
    { ask: 'What’s the part that wears you out?', reply: 'Being the one who notices. I see the bin is full, I ask, you do it. I’d like to stop being the one who asks.' },
    { ask: 'Why don’t you just tell me what needs doing?', reply: 'That’s the job I’m trying to give up.' },
  ], after: 'Sam wasn’t counting chores. The tiring part is noticing and assigning them. An offer to do two more a week would have missed it, and so would “just tell me”.' },
  { id: 'house', topic: 'Family', who: 'Dad', matter: 'Your father says it’s not the right time to sell the family house', side: 'He should sell it now.', asks: [
    { ask: 'Is it the market?', reply: 'The market’s fine.' },
    { ask: 'When would be the right time?', reply: 'When your sister is settled.' },
    { ask: 'What would you miss first?', reply: 'The spare room. She’s been back in it twice.' },
  ], after: 'He’s keeping a place for your sister. Neither answer says that alone, but two together do. A first answer is often only a direction, so the next question should follow it, not your plan.' },
  { id: 'fridays', topic: 'Work', who: 'Ines', matter: 'Your manager turned down remote Fridays', side: 'We’ve earned it, and the work would still get done.', asks: [
    { ask: 'Don’t you trust us?', reply: 'It isn’t about trust.' },
    { ask: 'What would need to be true for this to work?', reply: 'Ask me again after the first of the month. I can’t say more.' },
    { ask: 'Who decided?', reply: 'I can’t get into that.' },
  ], after: 'Her reason stays unconfirmed, even if your guess feels stronger now. You did learn that there’s a date, and something she can’t share. Filling the gap with “so it is about trust” would be adding, not hearing.' },
  { id: 'account', topic: 'Money', who: 'Noor', matter: 'Your partner keeps saying no to a joint account', side: 'A joint account would make the bills simpler.', asks: [
    { ask: 'What are you hiding?', reply: 'Nothing. This is why I don’t bring it up.' },
    { ask: 'When I say joint account, what do you picture?', reply: 'All our money in one place, and asking before I buy shoes.' },
    { ask: 'What if we only put in rent and bills?', reply: 'Oh. That’s all you meant? Yes.' },
  ], after: 'You weren’t disagreeing about the same thing. Noor refused a version you hadn’t proposed. The second question shows the difference, and the third happens to solve it.' },
  { id: 'playground', topic: 'News', who: 'Mr. Abara', matter: 'Your neighbor spoke against the new playground', side: 'The town’s children need a playground.', asks: [
    { ask: 'Don’t you like children?', reply: 'I raised four.' },
    { ask: 'What would you support instead?', reply: 'The same playground, on the old car park.' },
    { ask: 'What’s the part you object to most?', reply: 'The site. It floods every spring, and I’ve got photos.' },
  ], after: 'You agree on the goal and split on the place. That makes his point checkable: look at the site’s flood record. If you’d guessed he was against the goal, you were getting ready to argue about something you share.' },
  { id: 'checkup', topic: 'Health', who: 'Mum', matter: 'Your mother keeps putting off a check-up', side: 'She needs to go, and I’ve reminded her five times.', asks: [
    { ask: 'Are you scared?', reply: 'Don’t be silly.' },
    { ask: 'What’s it like when I bring this up?', reply: 'Like I’m a child. You’d already picked the day.' },
    { ask: 'Shall I just book it?', reply: 'You see? That’s what you do.' },
  ], after: 'Part of what she’s resisting is how you ask. That doesn’t rule out fear, so part of this is still unknown. The check-up still matters. This changes only how you raise it.' },
  { id: 'move', topic: 'Family', who: 'Theo', matter: 'Your brother says don’t take the job in another city', side: 'It’s the best offer I’ve had.', asks: [
    { ask: 'Why are you and Mum both against me?', reply: 'I’m not. Ask Mum.' },
    { ask: 'What would change for you if I went?', reply: 'I’d be the only one left to look after her.' },
    { ask: 'Don’t you want me to do well?', reply: 'Of course I do. That isn’t what I said.' },
  ], after: 'Two people can say the same no for different reasons. A plan for sharing your mother’s care speaks to Theo. It might not speak to her, so she’d need a question of her own.' },
  { id: 'handover', topic: 'Work', who: 'Tomas', matter: 'Your colleague won’t use the shared handover document', side: 'If everyone filled it in, nothing would get lost.', asks: [
    { ask: 'Too busy for the document?', reply: 'A bit.' },
    { ask: 'What matters most to you here: time, credit, or whether it’s up to date?', reply: 'Up to date, by a long way. Then time. I don’t care about credit.' },
    { ask: 'What would make it worth opening?', reply: 'If I could trust it. Half of it is from last year.' },
  ], after: 'Time was a real reason, but a small one. Had you stopped at the first answer, you’d have saved him minutes and changed nothing. He doesn’t trust it. Clearing out the old half comes first.' },
  { id: 'cal', topic: 'Friends', who: 'Cal', matter: 'A friend stopped speaking to you two years ago', side: 'I’d like to know what I did.', asks: [],
    said: ['I need some space.', 'Please don’t write again.'],
    after: 'The reason stays a guess. Cal has answered one question clearly: don’t get in touch. Asking, or sending a friend to ask, would ignore that. You can still write what you’d do differently in a friendship now.' },
];
