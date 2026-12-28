/**
 * Rounds for practice, and everyday things to borrow from. Every situation is
 * made up. The facts about the familiar side can be checked, and `from` says
 * where the ones that came out of a study were published.
 */
export interface BridgeShelfPlank {
  text: string;
  /** What it is on the side you know, and what it would be on the other. */
  there: string; here: string;
  /** The case that crosses it, shown only once the planks are down. */
  test: string;
  say: string;
}
export interface BridgeShelfRound {
  id: string; topic: string; name: string;
  mine: string; familiar: string;
  /** How the familiar thing works. */
  works: string;
  planks: readonly BridgeShelfPlank[];
  after: string;
  from?: { label: string; href: string };
}

export const BRIDGE_SHELF: readonly BridgeShelfRound[] = [
  { id: 'relay', topic: 'Work', name: 'The relay team', mine: 'Our team works like a relay race.', familiar: 'a relay race',
    works: 'Four runners, one baton. Each hands it to the next inside a marked zone, and the next runner is already moving when it arrives.',
    planks: [
      { text: 'The next person needs everything in hand when you let go.', there: 'the baton', here: 'the handoff', test: 'A designer hands over a page on Friday and goes on leave. On Monday there’s a question only the designer can answer.', say: 'It holds if what’s in the designer’s head gets written down too. A baton is all there in one piece. A handoff often isn’t.' },
      { text: 'Only one person should be working at a time.', there: 'one runner with the baton', here: 'one person on the job', test: 'Two people read the same draft side by side. One of them spots that the date is wrong.', say: 'It breaks. In a race, two people on one leg is waste. On a draft, the overlap is what caught the mistake.' },
      { text: 'Start moving before it reaches you.', there: 'the running start', here: 'joining the job early', test: 'The person taking over sits in on the last meeting before the handoff. On Monday they already know why the blue version was dropped.', say: 'It holds for this one. In a race the early start buys speed. Here it buys knowing the reasons. Fast relay times could never have told you that. It took a case from the job.' },
    ],
    after: 'The relay is worth keeping for the handoff, and it stops at “one at a time”. Something to try: have the next person join a day before you hand over.' },
  { id: 'kitchen', topic: 'Work', name: 'Before you cook', mine: 'Our meetings stall even when everyone prepares.', familiar: 'cooking a meal',
    works: 'You set out what you need before you start. If something you can’t do without is missing, the rest waits.',
    planks: [
      { text: 'One missing piece can hold up everything else.', there: 'a missing ingredient', here: 'whatever the decision lacks', test: 'Everyone has read the papers. Nobody in the room is allowed to spend the money.', say: 'It holds. The missing piece here is a person who can say yes, and no amount of reading replaces them.' },
      { text: 'Set out what you need before you start.', there: 'the ingredients on the counter', here: 'facts, options and permission', test: 'Halfway through, someone raises a problem nobody had thought of. Now the group needs a figure it didn’t bring.', say: 'It holds if you know what you’ll need. A recipe tells you in advance. A meeting can find out on the way.' },
      { text: 'We know what it should look like when it’s done.', there: 'the finished dish', here: 'the decision', test: 'Two people came in wanting a cheaper supplier. They leave agreeing the supplier isn’t the problem.', say: 'It breaks. A recipe ends where it said it would. A good meeting may change what everyone wants.' },
    ],
    after: 'Something to try: before the meeting, write down the decision and who can make it. Leave room for the decision itself to change.' },
  { id: 'recording', topic: 'Memory', name: 'Playing it back', mine: 'I remember it clearly, so that’s how it happened.', familiar: 'a video recording',
    works: 'A camera stores what was in front of it. Playing it again doesn’t change what’s stored.',
    planks: [
      { text: 'If I never took it in, I can’t play it back.', there: 'what the camera missed', here: 'what I didn’t notice', test: 'You’ve used the same coin for years. Which way does the head on it face?', say: 'It mostly holds. Seeing a thing often isn’t the same as taking it in. But a camera leaves a blank, and a memory may offer you a confident guess.' },
      { text: 'What I’m asked later can’t change what’s stored.', there: 'the question', here: 'someone’s question', test: 'People watch a film of a car crash. A week later, those asked earlier how fast the cars “smashed” are asked if they saw broken glass. 16 of 50 say yes. Of those asked about cars that “hit”, 7 of 50 do. There was no broken glass.', say: 'It breaks. One word in an earlier question went with more people remembering glass that wasn’t there.' },
      { text: 'A clear picture means a true one.', there: 'a sharp image', here: 'a vivid memory', test: 'Two sisters both clearly remember being the one who broke the vase.', say: 'It breaks. They can’t both be right, and it’s clear to both of them.' },
    ],
    after: 'The recording explains gaps better than it explains mistakes. Something to try: write it down the same day, before you talk it over.', from: { label: 'Loftus and Palmer, 1974', href: 'https://bpb-us-e2.wpmucdn.com/faculty.sites.uci.edu/dist/c/571/files/2024/08/LoftusPalmer_ReconstructionAuto_JVLVB1974.pdf' } },
  { id: 'snowball', topic: 'Money', name: 'The snowball', mine: 'Saving a little now hardly seems worth it.', familiar: 'a snowball rolling downhill',
    works: 'Snow sticks to the outside. The bigger the ball, the more it picks up on each turn.',
    planks: [
      { text: 'The bigger it gets, the more each turn adds.', there: 'snow on each turn', here: 'interest each year', test: 'You put in 1,000 at 5% a year and leave it. The first year adds 50. The fifteenth adds about 99.', say: 'It holds. Each year’s 5% is taken from a bigger pile. You can check it with a calculator.' },
      { text: 'A long hill beats a big first push.', there: 'the length of the hill', here: 'the number of years', test: 'One person puts in 1,000 and waits 40 years at 5%. Another puts in 2,000 and waits 20.', say: 'It holds here. The first ends with about 7,040 and the second with about 5,307. A bigger second sum would change that, so the hill doesn’t always win.' },
      { text: 'It can only get bigger.', there: 'the rolling ball', here: 'what my savings can buy', test: 'Savings grow 3% in a year when prices rise 6%.', say: 'It breaks. The number goes up and buys less, about 3% less. Snow doesn’t shrink because other snowballs grew.' },
    ],
    after: 'The snowball is good on time and quiet about prices. Something to try: compare the rate you get with how fast prices are rising.' },
  { id: 'wall', topic: 'Learning', name: 'Brick by brick', mine: 'I can’t move on until I’ve got this chapter perfect.', familiar: 'building a brick wall',
    works: 'Each row sits on the one below it. Lay a row badly and every row above it is off.',
    planks: [
      { text: 'The later parts rest on the earlier ones.', there: 'the bottom row', here: 'the basics', test: 'You try to read a story in Spanish without knowing the word for “not”.', say: 'It holds. Without it, you can’t tell “she came” from “she didn’t come”.' },
      { text: 'Finish one row before you start the next.', there: 'a finished row', here: 'a perfect chapter', test: 'A word you couldn’t keep in chapter 2 turns up nine times in chapter 5. By the ninth, you know it.', say: 'It breaks. Later chapters can finish the earlier ones. Bricks don’t do that.' },
      { text: 'What’s laid stays laid.', there: 'bricks in mortar', here: 'what I’ve learned', test: 'You learned forty words in May and didn’t look at them again. It’s now September.', say: 'It breaks. The wall is still there in September. A good few of the words won’t be.' },
    ],
    after: 'The wall is right that some things come first. It’s wrong about finishing. Something to try: go on to the next chapter, and look back at this one in a week.' },
  { id: 'plant', topic: 'Friends', name: 'Watering a friendship', mine: 'I haven’t looked after that friendship, so it’s probably dead.', familiar: 'keeping a houseplant',
    works: 'It needs small amounts of water, often. A month’s worth in one go can drown it.',
    planks: [
      { text: 'A little and often beats a lot at once.', there: 'a cup of water each week', here: 'short messages', test: 'You and an old friend talk twice a year, for three hours. You both come away glad.', say: 'It holds if the friendship is one that runs on small things. This one doesn’t, and it’s fine.' },
      { text: 'If it looks dead, it’s dead.', there: 'bare stems', here: 'a long silence', test: 'A fig tree drops every leaf in November. In May it’s green again.', say: 'It breaks, even for plants. Bare isn’t always dead, and silence isn’t always the end.' },
      { text: 'Keeping it alive is all up to me.', there: 'the one with the watering can', here: 'the one who writes first', test: 'You stop writing. Three weeks later they write to ask how you are.', say: 'It breaks. A plant can’t water you back. A friend can.' },
    ],
    after: 'The plant helps you see neglect. It has nothing to say about what the other person does. Something to try: send one line, with no apology for the gap.' },
  { id: 'car', topic: 'Health', name: 'The body as a car', mine: 'My body’s like a car, so I should save it from wear.', familiar: 'a car',
    works: 'It runs on fuel, needs regular checks, and every mile wears the parts a little.',
    planks: [
      { text: 'It stops when the fuel runs out.', there: 'an empty tank', here: 'missing a meal', test: 'Someone skips lunch and still walks home that evening.', say: 'It holds only over a longer stretch. A car stops dead. A body has stores to draw on.' },
      { text: 'The more you use a part, the sooner it wears out.', there: 'brake pads', here: 'bones and muscles', test: 'X-rays of 84 tennis players showed thicker bone in the arm that holds the racket than in the other arm.', say: 'It breaks. Living parts can build up when they’re used. That isn’t a promise about any amount of use, since overdoing it can injure you.' },
      { text: 'Small checks catch things before they get big.', there: 'the yearly service', here: 'a check-up', test: 'A blood pressure test finds a high reading in someone who feels completely well.', say: 'It holds for this one. High blood pressure usually can’t be felt. Whether a check is worth having depends on the check.' },
    ],
    after: 'The car is useful for checks and misleading about wear. This is about a comparison, not advice for your own body.', from: { label: 'Jones and others, 1977, in a later review', href: 'https://e-space.mmu.ac.uk/602217/1/CaseReport_ACCEPTED%20VERSION.pdf' } },
  { id: 'atom', topic: 'Science', name: 'A tiny solar system', mine: 'I’m trying to picture what an atom is like.', familiar: 'the solar system',
    works: 'Planets go round the Sun. The Sun holds more than 99.8% of all the mass, and its pull gets weaker with distance.',
    planks: [
      { text: 'Nearly all the mass sits in the middle.', there: 'the Sun', here: 'the nucleus', test: 'In a hydrogen atom, the nucleus is about 1,836 times as heavy as the electron.', say: 'It holds. That’s over 99.9% of the mass in the middle.' },
      { text: 'The pull gets weaker the further out you go.', there: 'gravity', here: 'the electric pull', test: 'Freeing the electron in a hydrogen atom from its usual place takes 13.6 units of energy. When it has been knocked about four times further out, freeing it takes 3.4.', say: 'It holds. Further out, there’s less to overcome. Both pulls weaken with distance by the same rule, though they’re different forces.' },
      { text: 'The small things go round on neat paths.', there: 'a planet’s orbit', here: 'an electron', test: 'You can say where Mars will be next Tuesday. For an electron, the best anyone can give is how likely it is to be found in each place.', say: 'It breaks. An electron in an atom has no track to draw. That’s why chemistry books show clouds.' },
    ],
    after: 'The solar system gives you the middle and the pull. It misleads you about paths, which is the part most drawings show.' },
  { id: 'rumor', topic: 'News', name: 'It’s going viral', mine: 'If I tell one person, the idea will spread by itself.', familiar: 'catching a cold',
    works: 'It passes from person to person. One contact can be enough, and nobody has to agree to it.',
    planks: [
      { text: 'It can grow very fast from one person.', there: 'the first person to sneeze', here: 'the first person I tell', test: 'You tell two people. Each of them tells two new people the next day, and so on. On the tenth day, 1,024 people hear it.', say: 'It holds if everyone passes it on and always to someone new. That’s rarely true for long, for colds or for news.' },
      { text: 'One contact is enough.', there: 'one handshake', here: 'one mention', test: 'In a study of 1,528 people online, people were more likely to join a health forum when several of their contacts had joined, not just one.', say: 'It breaks for this kind of thing. Hearing news can take one contact. Doing something new often takes a few.' },
      { text: 'People can pass it on without meaning to.', there: 'a cough on the bus', here: 'a remark at lunch', test: 'You tell a colleague you’ve started cycling to work. A month later, her neighbor mentions it to you.', say: 'It holds for the news that you cycle. Nobody else bought a bike.' },
    ],
    after: 'The cold is a fair picture of how news travels. It’s a poor one of how people change what they do. Something to try: tell three people who know each other.', from: { label: 'Centola, 2010', href: 'https://pubmed.ncbi.nlm.nih.gov/20813952' } },
  { id: 'captain', topic: 'Family', name: 'One captain', mine: 'A family needs one person in charge, like a ship.', familiar: 'a ship with a captain',
    works: 'One person gives the orders, because in a storm there’s no time to talk it over.',
    planks: [
      { text: 'When there’s no time, one person should decide.', there: 'a storm', here: 'an emergency at home', test: 'The kitchen fills with smoke. One parent says, “Everybody out, now.”', say: 'It holds. Nobody should be voting in a smoky kitchen.' },
      { text: 'The one in charge knows best.', there: 'years at sea', here: 'being the eldest', test: 'The family is choosing a school. The only one who’s been inside both schools is eleven.', say: 'It breaks. A captain is there because of what they know about ships. Being in charge at home doesn’t bring that with it.' },
      { text: 'Everyone’s in the same boat.', there: 'one hull', here: 'one household', test: 'A move brings one parent a better job and takes a daughter away from her friends.', say: 'It holds if you mean they all move together. It doesn’t mean the move costs them all the same.' },
    ],
    after: 'The ship fits an emergency, and most family decisions aren’t one. Something to try: agree in advance which things one person can decide alone.' },
];

/** An everyday thing, how it works, and questions that push on it. */
export interface FamiliarThing { id: string; name: string; works: string; pushes: readonly [string, string] }
export const FAMILIAR: readonly FamiliarThing[] = [
  { id: 'kitchen', name: 'a kitchen before dinner', works: 'Everything is chopped and set out before the first pan is hot.', pushes: ['A recipe says what the dish will be. What if yours changes its mind halfway?', 'An onion waits quietly on the board. What if one of your pieces can’t wait?'] },
  { id: 'drawer', name: 'a junk drawer', works: 'Things go in without a plan, and the ones you use most work their way to the front.', pushes: ['A screwdriver can only be in one place. What if one of yours belongs in two?', 'You know a screwdriver when you see it. What if you’ve forgotten what one of yours was for?'] },
  { id: 'relay', name: 'a relay race', works: 'One person carries the baton, then hands it to someone already running.', pushes: ['Only one runner carries the baton. When would yours need two people at once?', 'The track is marked out in advance. What if nobody knows where your next leg goes?'] },
  { id: 'garden', name: 'a vegetable garden', works: 'You plant early, water often and wait. Not everything comes up.', pushes: ['A carrot doesn’t mind being pulled up. Who minds in yours?', 'The seasons come round again. What if yours only gets one chance?'] },
  { id: 'junction', name: 'a busy crossroads', works: 'Everyone gets through because everyone takes turns, even with nobody watching.', pushes: ['Every car wants the same thing: to get across. What if the people in yours want different things?', 'An ambulance goes first. What would count as one in yours?'] },
  { id: 'suitcase', name: 'packing a suitcase', works: 'It only holds so much, so each thing you put in keeps something else out.', pushes: ['A sock is the same size every time. What if one of your things keeps growing?', 'You can buy a toothbrush when you get there. What couldn’t you replace?'] },
  { id: 'jigsaw', name: 'a jigsaw puzzle', works: 'You find the edges first, then work in. Every piece has one place.', pushes: ['The picture is on the box. What if there’s no picture for yours?', 'Every piece is in the box. What if one of yours was never there?'] },
  { id: 'bike', name: 'learning to ride a bike', works: 'Nobody can explain it to you. You wobble, fall off, and one day you don’t.', pushes: ['You find out in a second that you’ve fallen. What if yours takes a year to show?', 'A bike stays the same while you learn. What if yours changes as you go?'] },
  { id: 'band', name: 'a band rehearsing', works: 'Each person learns their own part alone, and then they find out what doesn’t fit.', pushes: ['Everyone has the same song. What if two people in yours are playing different ones?', 'A wrong note is over in a second. What if a mistake in yours stays?'] },
  { id: 'fire', name: 'a campfire', works: 'It needs feeding and it needs air. Pile on too much wood and it goes out.', pushes: ['A fire can be lit again from cold. Could yours?', 'Nobody argues about whether a fire is out. How would you know with yours?'] },
  { id: 'house', name: 'moving house', works: 'You only find out how much you have when you have to carry it.', pushes: ['On moving day it’s all over by evening. What if yours never has a last box?', 'You can leave the sofa behind. What can’t be left in yours?'] },
  { id: 'half', name: 'half-time in a football match', works: 'Everyone stops, looks at what’s happening, and changes the plan while it still counts.', pushes: ['The score is on the board. What if nobody agrees on the score in yours?', 'The other team stops too. What if nothing stops for you?'] },
];
/** For something the person thought of, where the Room can't know how it works. */
export const PUSHES: readonly string[] = [
  'Picture something that belongs in two places at once. Does this still carry?',
  'Picture it going badly wrong. Who pays on each side?',
  'Picture ten times as much of it. Does this still carry?',
  'Picture two people who want opposite things from it.',
  'Picture the same thing a year from now. What has changed on your side only?',
  'Picture someone new doing it, who doesn’t know what you know.',
];
