/* The tools in the room: what each is called, where it stands, and how it is drawn.
   A tool here is a finished game. Opening it asks the app to open that game. */
(function (root) {
  /* at: middle of the tool on its wall. base: what it stands on or hangs from. size: its drawing's width.
     out: how far it stands from the wall. box: the part of the 1000 x 1000 drawing that has something in it.
     flatDown: how much lower it stands in the flat room, where the floor is a strip below the wall.
     parts: a tool that stands in more than one piece says these for each. */
  const TOOLS = [
    { id: 'bridge', name: 'The bridge', goal: 'Build a bridge between two ideas, plank by plank, then walk across and see where it gives.', today: 'where does the likeness give?', colour: '--def',
      wall: 0, at: 600, base: 507, foot: 900, size: 372, out: 36, box: [40, 230, 960, 912], master: 'bridge' },
    { id: 'scale', name: 'The scale', goal: 'Put your hours or money on it, build another option that fits, and choose with the cost in view.', today: 'what does it cost you?', colour: '--act',
      wall: 0, at: 990, base: 431, foot: 900, size: 272, out: 36, box: [40, 60, 960, 915], master: 'scale' },
    { id: 'ladder', name: 'The ladder', goal: 'Sort what you saw from the story you told yourself about it.', today: 'what did you really see?', colour: '--q',
      wall: 1, at: 224, base: 637, foot: 900, size: 600, out: 112, box: [310, 54, 690, 922], master: 'ladder', extra: { narrow: .62 } },
    { id: 'caliper', name: 'The caliper', goal: 'Squeeze a definition from 40 words to one and see which words survive every cut.', today: 'which words do the work?', colour: '--def',
      wall: 1, at: 600, base: 552, foot: 794, size: 360, out: 74, box: [55, 300, 955, 800], master: 'caliper', extra: { way: 'up' } },
    { id: 'loop', name: 'The loop', goal: 'Set each belt, turn the first wheel, and see if the problem feeds itself.', today: 'does it feed itself?', colour: '--act',
      wall: 2, at: 284, base: 446, foot: 836, size: 340, out: 14, box: [30, 122, 970, 842], master: 'loop', extra: { hang: 1 } },
    { id: 'fuse', name: 'The fuse box', goal: 'Your plan already failed. Pull the two fuses that blew and decide what you\'ll do this week.', today: 'where would the plan fail?', colour: '--act',
      wall: 2, at: 920, base: 446, foot: 900, size: 300, out: 26, box: [55, 62, 948, 925], master: 'fuses' },
    { id: 'sieve', name: 'The sieve', goal: 'Seal a forecast, or pour the whole batch through and see how many alarms were real.', today: 'how likely is it, really?', colour: '--cla',
      wall: 2, at: 610, base: 552, foot: 868, size: 262, out: 70, box: [140, 230, 970, 892], master: 'sieve' },
    { id: 'crucible', name: 'The crucible', goal: 'Put one of your positions in the fire. Noesis turns up the heat with the strongest objections, and you see what survives.', today: 'what would survive the heat?', colour: '--cla',
      wall: 3, at: 370, base: 636, foot: 900, size: 216, out: 88, box: [110, 90, 890, 925], master: 'crucible' },
    { id: 'chairs', name: 'Two chairs', goal: 'Say your side, then sit in their chair and answer as they would.', today: 'what would they say back?', colour: '--exp',
      // The pair sits at an angle to the fire: the red chair farther back, the blue one nearer to you.
      wall: 3, base: 640, foot: 935, size: 408, master: 'chairs', extra: { bubble: .75 }, parts: [
        { at: 842, out: 120, flatDown: 64, box: [18, 176, 524, 955], extra: { only: 'red' } },
        { at: 868, out: 262, flatDown: 128, box: [476, 176, 982, 955], extra: { only: 'blue' } }] },
  ];

  /* What each tool was called in the room before, and what it asked, by the short name this
     browser's old lines were kept under. The nine that left the room are here so their lines
     still say where they came from. Never remove one. */
  const CALLED = {
    bridge: ['The analogy bridge', 'Build a bridge between two ideas, plank by plank, then walk across and see where it gives.', '--def'],
    scale: ['The scale', 'Put your hours or money on it, build another option that fits, and choose with the cost in view.', '--act'],
    ladder: ['The ladder', 'Sort what you saw from the story you told yourself about it.', '--q'],
    distill: ['The caliper', 'Squeeze a definition from 40 words to one and see which words survive every cut.', '--def'],
    loop: ['The belt wheels', 'Set each belt, turn the first wheel, and see if the problem feeds itself.', '--act'],
    fuse: ['The fuse box', 'Your plan already failed. Pull the two fuses that blew and decide what you\'ll do this week.', '--act'],
    sieve: ['The sieve', 'One test flags your laptop. Guess the odds, then pour the whole batch through.', '--cla'],
    crucible: ['The crucible', 'Put one of your positions in the fire. Noesis turns up the heat with the strongest objections, and you see what survives.', '--cla'],
    chair: ['Two chairs', 'Say your side, then sit in their chair and answer as they would.', '--exp'],
    veil: ['The veil', 'Choose a rule before you know who you\'ll be, then see if you still agree once you do.', '--int'],
    ship: ['The ship', 'Replace planks until it stops being the same ship. Then the old planks come back.', '--def'],
    machine: ['The telescope', 'Each week it points at a different thought experiment. Answer it, then a twist, and see what you value.', '--int'],
    ice: ['The iceberg', 'Sink each thought to its layer, from what happened down to the belief under it.', '--exp'],
    dice: ['Three dice', 'Throw a viewpoint, a limit and a time you\'d never pick, and look at your problem through them.', '--enc'],
    tree: ['The dominoes', 'Tip over a rule you\'re about to set and watch what it knocks down next, and what that knocks down.', '--act'],
    rule: ['The rule box', 'Crack a hidden rule. The trick is testing numbers you expect to fail.', '--q'],
    order: ['The order trap', 'Judge two cases that differ in one detail. See if the one you met first changed how you judged the second.', '--cla'],
    thirds: ['Two thirds of the average', 'Pick a number, guess the crowd, and see how many steps ahead you think.', '--enc'],
  };

  /** A tool's drawing at one moment of its movement. No moment is the tool at rest. */
  function draw(tool, night, moment, part = tool) {
    const options = { night, ink: 2000 / tool.size, uid: 'room-' + tool.id, shadow: tool.out < 30 ? false : undefined, ...tool.extra, ...part.extra };
    // Nobody sits in the chairs, so what moves is whose turn it is to speak.
    if (tool.master === 'chairs') { if (moment !== undefined && moment < .94) options.quiet = Math.floor(moment * 4.25) % 2 ? 'red' : 'blue'; } else if (moment !== undefined) options.p = moment;
    return root.Noesis.draw(tool.master, options);
  }

  /** The three tools chalked up for a day, one from each of three walls. The same day always gives the same three. */
  function setOut(date) {
    const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 6e4) / 864e5);
    return [0, 1, 2].map(turn => { const wall = TOOLS.filter(tool => tool.wall === (day + turn) % 4); return wall[Math.floor(day / 4) % wall.length]; });
  }

  root.RoomTools = { TOOLS, CALLED, draw, setOut };
})(window);
