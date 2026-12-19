'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

const scenarios = [
  {
    id: 'water',
    title: 'Share water during a dry week',
    decision: 'A neighborhood coordinator has to ration one tank between household use and a community garden for seven days.',
    starting: 'The tank starts with 1,000 liters. Household essentials need 800 liters this week and the garden needs 300. No rain or refill is expected.',
    rule: 'Compare liters delivered against liters needed. Count a shortfall separately for each group.',
    options: [
      { title: 'Cover household essentials first', outcome: 'Households receive 800 of 800 liters. The garden receives 200 of 300 and falls 100 liters short.' },
      { title: 'Cut both allocations by the same percentage', outcome: 'Rounded to whole liters, households receive 727 and the garden receives 273. Their shortfalls are 73 and 27 liters.' },
    ],
    check: 'Repeat with 900 and 1,200 liters. Check the household minimum and garden needs against measurements. This example assumes everyone follows the ration and that water can be allocated without losses.',
  },
  {
    id: 'shifts',
    title: 'Allocate unpopular shifts',
    decision: 'Four coworkers need to cover two unpopular shifts. The scheduler can rotate assignments or let people volunteer first.',
    starting: 'All four are available this week. Lee and Dana covered the two shifts last week. Dana volunteers for one this week. Each coworker can take at most one.',
    rule: 'Fill both shifts and count repeat assignments. Under rotation, assign workers who skipped last week. Under volunteering, fill the remaining slot with someone who skipped last week.',
    options: [
      { title: 'Rotate both shifts', outcome: 'Both shifts are covered. Nobody gets a repeat shift, but Dana does not receive the volunteered slot.' },
      { title: 'Take volunteers first', outcome: 'Both shifts are covered and Dana gets the slot requested. One coworker takes an unpopular shift two weeks in a row.' },
    ],
    check: 'Run it for another week with nobody volunteering, then with a coworker unavailable. A repeat assignment may feel different when it was freely chosen.',
  },
  {
    id: 'meetings',
    title: 'Make room for quieter voices',
    decision: 'A facilitator can open a meeting with short individual turns or a free discussion.',
    starting: 'Six people have 12 minutes. In the last open discussion, two people used eight minutes and four shared the remaining four.',
    rule: 'Compare guaranteed time per person and unstructured time left. In the round, assume each person uses their allotted minute. For free discussion, use the last meeting as the comparison case.',
    options: [
      { title: 'Give everyone one minute first', outcome: 'Everyone gets an opening turn and six minutes remain for group discussion.' },
      { title: 'Open with free discussion', outcome: 'All 12 minutes are unstructured. Each other person averaged one minute in the comparison meeting, with no guarantee of an opening turn.' },
    ],
    check: 'Track speaking time in later meetings. Also ask whether people could raise what mattered to them. Speaking time alone only measures airtime.',
  },
];

const template = [
  ['Question and time span', 'What decision are you testing, and how long does the world run?'],
  ['People and incentives', 'Who can act, who is affected, and what does each person or group care about?'],
  ['Starting conditions', 'List initial resources and constraints with units, sources, and plausible ranges.'],
  ['Choices and rules', 'List two or more actions, including a baseline. Write an if–then rule for what each action changes and when.'],
  ['Outcomes and tradeoffs', 'Choose what to measure. Compare who benefits, who bears a cost, and what changes over time.'],
  ['Limits and checks', 'Name what you left out. Change an uncertain assumption and check whether the result changes. Use real observations to check important inputs and rules.'],
];

type Scenario = (typeof scenarios)[number];

function ScenarioExample({ scenario }: { scenario: Scenario }) {
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <Card className="space-y-4 p-4 sm:p-6">
      <h2 className="font-headline text-xl font-semibold">{scenario.title}</h2>
      <p className="text-sm">{scenario.decision}</p>
      <dl className="grid gap-3 text-sm">
        <div><dt className="font-semibold">Starting conditions</dt><dd>{scenario.starting}</dd></div>
        <div><dt className="font-semibold">Rule</dt><dd>{scenario.rule}</dd></div>
      </dl>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Choose an action</legend>
        <div className="flex flex-wrap gap-2">
          {scenario.options.map((option, index) => (
            <Button key={option.title} type="button" variant={choice === index ? 'default' : 'outline'}
              className="h-auto min-h-11 whitespace-normal text-left" aria-pressed={choice === index} onClick={() => setChoice(index)}>
              {option.title}
            </Button>
          ))}
        </div>
      </fieldset>
      {choice !== null && <p className="rounded-md bg-muted p-3 text-sm" role="status">{scenario.options[choice].outcome}</p>}
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">How to check this model</summary>
        <p className="mt-2">{scenario.check}</p>
      </details>
    </Card>
  );
}

export function WorldScenarioExamples() {
  return (
    <div className="max-w-4xl space-y-4 pb-10 pt-4">
      <p className="text-sm text-muted-foreground">Try two choices and compare what follows under the same conditions. The starting numbers are illustrative.</p>
      {scenarios.map(scenario => <ScenarioExample key={scenario.id} scenario={scenario} />)}
      <Card className="space-y-3 p-4 sm:p-6">
        <h2 className="font-headline text-xl font-semibold">Make your own scenario</h2>
        <p className="text-sm text-muted-foreground">Use the water example as a model. Replace each field with details from a decision you want to explore.</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {template.map(([label, prompt]) => (
            <div key={label} className="rounded-md border border-border p-3">
              <dt className="font-semibold">{label}</dt>
              <dd className="mt-1 text-muted-foreground">{prompt}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
