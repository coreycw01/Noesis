// Builds the three printable test kits. Run: node docs/thinking-games/test-kits/build.cjs
const path = require('path');
const { chromium } = require('playwright');

const css = `
@page { size: Letter; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font: 10.5pt/1.38 Inter, Arial, sans-serif; color: #000 }
.page { width: 8.5in; height: 11in; padding: .55in .65in .6in; position: relative; break-after: page; overflow: hidden }
.page:last-child { break-after: auto }
header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 5px; margin-bottom: 12px; font-size: 9pt }
header b { text-transform: none }
footer { position: absolute; left: .65in; right: .65in; bottom: .32in; font-size: 8pt; display: flex; justify-content: space-between; color: #333 }
h1 { font-size: 19pt; line-height: 1.15; margin: 0 0 6px }
h2 { font-size: 11.5pt; margin: 13px 0 4px }
p { margin: 0 0 6px } ul, ol { margin: 0 0 6px; padding-left: 19px } li { margin-bottom: 3px }
.say { border-left: 4px solid #000; padding: 3px 0 3px 10px; margin: 5px 0 8px }
.fail { border: 2.5px solid #000; padding: 8px 11px; margin: 9px 0 }
.fail p:last-child, .say p:last-child, .fail ul:last-child { margin-bottom: 0 }
table { border-collapse: collapse; width: 100%; margin: 5px 0 9px; font-size: 9.3pt }
th, td { border: 1px solid #000; padding: 4px 6px; text-align: left; vertical-align: top }
th { background: #eee; font-weight: 600 }
.step { display: flex; gap: 10px; margin: 0 0 10px }
.step > i { flex: 0 0 23px; height: 23px; border: 1.6px solid #000; border-radius: 50%; font: 700 10pt/20px Inter, Arial; text-align: center }
.step > div { flex: 1 }
.l { border-bottom: 1px solid #777; height: 25px }
.b { display: inline-block; width: 11px; height: 11px; border: 1.4px solid #000; vertical-align: -1px; margin-right: 5px }
.o { display: inline-block; width: 15px; height: 15px; border: 1.4px solid #000; border-radius: 50%; margin-right: 5px; vertical-align: -3px }
.in { margin-right: 18px; white-space: nowrap }
.small { font-size: 9pt } .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px }
.card { border: 1.6px dashed #000; padding: 10px 13px; margin-bottom: 11px }
.slip { border: 1.5px solid #000; padding: 8px 11px 6px; margin-bottom: 10px }
.slip p { margin-bottom: 4px } .slip .l { height: 19px }
.slip { padding: 6px 11px 4px; margin-bottom: 8px }
.strip { border: 1.6px dashed #000; padding: 9px 12px; margin-bottom: 9px; display: grid; grid-template-columns: 1fr 150px 1.05fr; gap: 14px; align-items: center }
.strip .l { height: 30px }
`;
const l = (n = 1) => '<div class="l"></div>'.repeat(n);
const b = (...t) => t.map(x => `<span class="in"><span class="b"></span>${x}</span>`).join('');
const o = n => '<span class="o"></span>'.repeat(n);
const s = (n, h) => `<div class="step"><i>${n}</i><div>${h}</div></div>`;
const say = h => `<div class="say">${h}</div>`;
const row5 = (cols, h = 40) => [1, 2, 3, 4, 5].map(n => `<tr style="height:${h}px"><td><b>P${n}</b></td>${'<td></td>'.repeat(cols)}</tr>`).join('');

const helpRule = `<h2>If they get stuck</h2>
<p>You may read the printed words aloud again, or say one of these:</p>
<ul><li>"What are you thinking?"</li><li>"What would you do if I weren't here?"</li></ul>
<p><b>Anything else counts as help.</b> That includes giving an example, explaining a step, or pointing to the right place. If they can't go on, help them, then mark "needed help" and note the step.</p>`;
const intro = (length, later) => say(`<p>"I'm testing a game on paper. I'm not testing you. If something is confusing, the game is at fault.</p>
<p>It takes about ${length}. ${later} You can skip anything or stop at any time, and you don't have to say why. You keep your sheets. Please use initials, not names. I'll write down what happens, but not the private details."</p>`);
const recruit = extra => `<h2>Find five adults</h2>
<ul><li>Choose people who haven't seen these games or helped design them.</li><li>Use different people for each kit. Someone who has played one game knows to expect a check-back.</li>${extra}<li>Don't pay people for finishing, and don't chase them. That would hide the drop-off you're looking for. If you give a thank-you, give it at the first session, whatever happens next.</li></ul>`;
const after = `<h2>Then ask about the spare sheets</h2>
<p>Ask this last, on day 14: <b>"What happened to the spare sheets?"</b> Starting another round unprompted is the best early sign that someone would come back. It doesn't change the pass or fail result.</p>`;
const verdict = `<h2>What the result means</h2>
<p><b>Failed:</b> fix the design and test again with new people. Don't change the failure line after seeing results. <b>Not failed:</b> five people didn't break it. That isn't proof that it works, or that it improves anyone's thinking. Don't report these counts as percentages.</p>`;

const kits = {
'two-chairs': { name: 'Two chairs', pages: [
['Tester', `<h1>Two chairs: before and during</h1>
<p><b>What this tests:</b> will people really go and ask the other person? If they won't, the game has no reveal.</p>
<div class="fail"><p><b>It fails if three of the five don't ask within seven days.</b> If that happens, cut the game.</p>
<p class="small"><b>"Asked" means</b> they put their question, or one close to it, to the person, in speech or writing. It still counts if the person wouldn't answer. "I never got the chance" counts as not asked.</p></div>
${recruit('<li>Each person needs a real, ordinary disagreement with someone they can safely ask. Exclude anyone they fear, and anyone who has asked not to be contacted.</li>')}
<h2>Print for each person</h2>
<p>Sheets A, B and C, <b>twice</b>. One set is the spare. Print on one side only. Bring two envelopes (one is for the spare set) and a pen.</p>
<h2>Run the session (about 25 minutes)</h2>
<ol><li>Read this aloud:</li></ol>
${intro('25 minutes today, and a few minutes at home', 'I\'ll send one reminder, then get in touch after a week and again after two.')}
<ol start="2"><li>Hand over sheet A. Start your timer. Stay quiet while they work.</li>
<li>When they finish, stop the timer. They fold sheet A, seal it in the envelope and keep it.</li>
<li>Give them sheets B and C, then the spare set. Say:</li></ol>
${say('<p>"Fill in sheet B after you\'ve asked. Open the envelope only when sheet B tells you to. This other set is spare. It\'s yours, and you don\'t need to do anything with it."</p>')}
<p>Don't say you hope they'll ask. Don't offer to help them word the question.</p>`],
['Tester', `<h1>Two chairs: stuck, reminders and safety</h1>
${helpRule}
<h2>Stop the round if</h2>
<ul><li>they can't tick all three safety boxes on sheet A and have nobody else to choose</li><li>they become upset, or describe being hurt, threatened or controlled</li></ul>
<p>Put the sheets away and don't suggest contacting the person. If someone may be in danger, help them reach local emergency or support services. Replace them with a new person and don't count the round.</p>
<h2>Messages to send</h2>
<table><tr><th style="width:17%">When</th><th>Send exactly this</th></tr>
<tr><td><b>Day 4</b><br>one reminder</td><td>"Hi. This is the one reminder about the paper game. Your sheet B is there if you want it. No reply needed."</td></tr>
<tr><td><b>Day 8</b><br>check-back</td><td>"Hi. Could we talk for five minutes about the paper game? It's fine if nothing happened."</td></tr>
<tr><td><b>Day 14</b><br>last question</td><td>"Hi. Last question about the paper game: what happened to the spare sheets?"</td></tr></table>
<h2>Ask on day 8, in this order</h2>
<ol><li>"What happened with the question?" <span class="small">Wait. Don't ask "Did you ask it?" first, because people may say yes to please you.</span></li>
<li><i>If they asked:</i> "How did you put it?" and "What did you do first afterward: write their words or open the envelope?"</li>
<li><i>If they asked:</i> "Has anything changed in how you see the disagreement? It's fine if not."</li>
<li><i>If they didn't:</i> "What got in the way?"</li>
<li>"Was there anything in the sheets that felt unfair or unpleasant?"</li></ol>
<p>Don't ask what the other person said. That person hasn't agreed to be part of this.</p>
${after}`],
['Tester', `<h1>Two chairs: score sheet</h1>
<p>Use P1 to P5, never names. Keep contact details somewhere else and delete them after day 14.</p>
<table><tr><th style="width:6%"></th><th style="width:11%">Start date</th><th style="width:11%">Minutes on sheet A</th><th style="width:19%">Needed help? Which step?</th><th style="width:12%">Asked by day 7? Y / N</th><th>What got in the way, or what changed</th><th style="width:13%">Wrote words before opening?</th><th style="width:11%">Used a spare?</th></tr>${row5(7, 68)}</table>
<div class="fail"><p><b>Number who didn't ask: ____ of 5.</b> &nbsp; ${b('0 to 2: not failed', '3 or more: failed, cut the game')}</p></div>
<p>You can stop early once three haven't asked.</p>
<h2>Also watch for (not a failure by itself)</h2>
<ul><li>Sheet A takes more than five minutes. The design promised less, so note the slowest step.</li><li>They opened the envelope first. The app would then need to hide the guess until the reply is in.</li><li>Their question contains their guess, even after the checks on sheet A.</li></ul>
${verdict}`],
['Player sheet A', `<h1>Before you ask</h1>
<p>Use initials, not names. Nobody will collect this sheet.</p>
${s(1, `<p><b>Who disagrees with you, and about what?</b></p>${l(2)}`)}
${s(2, `<p><b>Tick all three.</b> If you can't, choose someone else.</p><p><span class="b"></span>I'm not afraid of what they might do if I ask.</p><p><span class="b"></span>They haven't asked me to leave them alone.</p><p><span class="b"></span>I could hear an answer I don't like.</p>`)}
${s(3, `<p><b>What do you think should happen?</b></p>${l(2)}`)}
${s(4, `<p><b>Guess their main reason.</b></p>${l(2)}<p style="margin-top:9px">How sure are you? Fill in 0 to 10 circles. &nbsp; ${o(10)}</p>`)}
${s(5, `<p><b>Name something you both care about,</b> such as safety, money, time or being fair.</p>${l(1)}<p style="margin-top:8px">Now write your guess again, as a way of protecting that thing.</p>${l(2)}`)}
${s(6, `<p><b>Write one question to ask them.</b></p>${l(2)}<p style="margin-top:8px"><span class="b"></span>It doesn't mention my guess. &nbsp;&nbsp;<span class="b"></span>It needs more than a yes or no.</p>`)}
${s(7, `<p><b>When might you ask?</b> Day and place: ______________________________________</p>`)}
<p><b>Copy your question onto sheet B.</b> Then fold this sheet and seal it in the envelope.</p>`],
['Player sheet B', `<h1>Take this with you</h1>
<h2>My question</h2>${l(3)}
<h2 style="margin-top:26px">After you ask, write what they said</h2>
<p>Use their own words, as closely as you can remember. Don't explain or correct them yet. If they didn't answer, write that.</p>
${l(13)}
<h2 style="margin-top:24px">Anything you didn't understand?</h2>${l(3)}
<p style="margin-top:20px"><b>Written it down? Now open the envelope and go to sheet C.</b></p>`],
['Player sheet C', `<h1>Compare</h1>
<p>Put sheets A and B side by side.</p>
${s(1, `<p><b>Break your guess into parts.</b> Tick one box for each.</p>
<table><tr><th>Part of my guess</th><th style="width:21%">They said this too</th><th style="width:24%">They didn't mention this</th></tr>${'<tr style="height:44px"><td></td><td></td><td></td></tr>'.repeat(3)}</table>
<p class="small">"Didn't mention" doesn't mean you were wrong. They may have left it out.</p>`)}
${s(2, `<p><b>What did they say that you hadn't thought of?</b></p>${l(3)}`)}
${s(3, `<p><b>Look at what you thought should happen.</b> What now?</p><p>${b('Keep it', 'Change it', 'Undecided')}</p><p>If you're changing it, write the new version.</p>${l(3)}`)}
${s(4, `<p><b>Is there another question you'd like to ask?</b> You can leave this blank.</p>${l(2)}`)}
<p style="margin-top:14px">That's the end of the round.</p>`],
]},
'sieve': { name: 'Sieve', pages: [
['Tester', `<h1>Sieve: before and during</h1>
<p><b>What this tests:</b> will people come back and mark their predictions, and will they do it honestly?</p>
<div class="fail"><p><b>It fails if either of these happens:</b></p><ul><li>three of the five settle fewer than four of their five predictions</li><li>two of the five change what counts as wrong after they know the result</li></ul>
<p class="small" style="margin-top:6px"><b>"Settled" means</b> they marked it happened, didn't happen or can't tell, <b>before</b> your day 8 check-back. Marking it while you talk doesn't count. <b>"Changed" means</b> they rewrote the "I'm wrong if" line, or judged the result by a different line from the one they wrote.</p></div>
${recruit('')}
<h2>Print for each person</h2><p>Sheets A, B and C, <b>twice</b>. One set is the spare. Bring a pen, not a pencil.</p>
<h2>Run the session (about 25 minutes)</h2>
<ol><li>Read this aloud:</li></ol>
${intro('25 minutes today, and a few minutes over the next week', 'I\'ll send one reminder, then get in touch after a week and again after two.')}
<ol start="2"><li>Hand over sheets A and B. Start your timer. Stay quiet while they work.</li>
<li>When they finish, stop the timer. Ask: "May I photograph your 'I'm wrong if' lines? I'll delete the photo after we talk next week." If they say no, ask them to copy only those lines onto a slip for you.</li>
<li>Hand over sheet C and the spare set. Say:</li></ol>
${say('<p>"When you know how one turned out, mark it and add it to sheet C. This other set is spare. It\'s yours, and you don\'t need to do anything with it."</p>')}`],
['Tester', `<h1>Sieve: stuck, reminders and check-back</h1>
${helpRule}
<h2>One thing you must check</h2>
<p>All five predictions need a due date within seven days. If one is later, point to the printed rule and ask them to choose another. This doesn't count as help.</p>
<p>If someone picks a prediction about a medical result, danger or another person's private trouble, ask them to use something lighter.</p>
<h2>Messages to send</h2>
<table><tr><th style="width:17%">When</th><th>Send exactly this</th></tr>
<tr><td><b>Day 5</b><br>one reminder</td><td>"Hi. This is the one reminder about the prediction sheets. They're there if you want them. No reply needed."</td></tr>
<tr><td><b>Day 8</b><br>check-back</td><td>"Hi. Could we talk for five minutes about the prediction sheets? Please bring them just as they are. It's fine if they're blank."</td></tr>
<tr><td><b>Day 14</b><br>last question</td><td>"Hi. Last question about the prediction sheets: what happened to the spare set?"</td></tr></table>
<h2>Do this on day 8, in this order</h2>
<ol><li>Count the predictions already marked. Do this before you discuss any of them.</li>
<li>For each marked one, ask: "How did you decide?" Compare the answer with your photo.</li>
<li>If any are blank: "What got in the way?"</li>
<li>"What did you make of sheet C?" <span class="small">Note whether they treat five results as proof of anything.</span></li>
<li>"Was there anything in the sheets that felt unfair or unpleasant?"</li>
<li>Delete the photo while they watch, or destroy the slip.</li></ol>
${after}`],
['Tester', `<h1>Sieve: score sheet</h1>
<p>Use P1 to P5, never names. Keep contact details somewhere else and delete them after day 14.</p>
<table><tr><th style="width:6%"></th><th style="width:10%">Start date</th><th style="width:11%">Minutes on A and B</th><th style="width:17%">Needed help? Which step?</th><th style="width:12%">Settled before day 8 (0 to 5)</th><th style="width:13%">Changed a "wrong if" line? Y / N</th><th>What got in the way</th><th style="width:11%">Used a spare?</th></tr>${row5(7, 64)}</table>
<div class="fail"><p><b>Number who settled fewer than four: ____ of 5.</b> &nbsp; ${b('0 to 2', '3 or more: failed')}</p><p><b>Number who changed a line: ____ of 5.</b> &nbsp; ${b('0 or 1', '2 or more: failed')}</p></div>
<p>You can stop early once either line is crossed.</p>
<h2>Also watch for (not a failure by itself)</h2>
<ul><li>Writing one prediction takes more than five minutes. In the app, one prediction is one round. Divide the total by five.</li><li>Four or five predictions are at 90%. They may be choosing only sure things.</li><li>Someone works to make a prediction come true. That's why sheet C keeps "up to me" separate.</li><li>A single miss at 90% bothers them.</li></ul>
${verdict}`],
...[['Player sheet A', [1, 2, 3], `<h1>Five predictions</h1>
<p>Predict small, real things that you'll know within a week, such as "The parcel will come by Friday." Use a pen.</p>
<ul class="small"><li><b>1 to 3</b> must be known within <b>two days</b>. <b>4 and 5</b> must be known within <b>seven days</b>.</li><li>Make at least one that feels like a <b>coin flip</b>.</li><li><b>How sure:</b> 5 out of 10 is a coin flip. 7 means probably. 9 means almost sure.</li><li><b>Before now:</b> think of up to ten similar times. How many turned out this way? Then keep or change how sure you are.</li></ul>`],
['Player sheet B', [4, 5], `<h1>Two more, known within seven days</h1>`]].map(([t, ns, head]) => [t, head + ns.map(n => `<div class="slip"><p><b>${n}. I predict that</b></p>${l(1)}
<p style="margin-top:8px"><b>I'll know by</b> (day): ________________ &nbsp;&nbsp; This is mostly: ${b('up to me', 'not up to me')}</p>
<p><b>I'm wrong if</b></p>${l(1)}
<p style="margin-top:8px"><b>How sure?</b> &nbsp;${b('5 out of 10', '7 out of 10', '9 out of 10')}</p>
<p><b>Before now:</b> it turned out this way ____ of the last ____ times. &nbsp; <span class="b"></span>No idea</p>
<p><b>After looking back:</b> &nbsp;${b('keep it', 'change it to 5', 'to 7', 'to 9')}</p>
<p style="border-top:1px solid #000;padding-top:6px;margin-bottom:0"><b>Later:</b> &nbsp;${b('it happened', "it didn't happen", "can't tell")}</p></div>`).join('') + (n5 => n5 ? `<h2>When you know a result</h2><p>Read your "I'm wrong if" line first. Mark the result by that line, even if you now wish you'd written it differently. Then add it to sheet C.</p><p>If your line doesn't settle it, mark "can't tell". That's a real answer.</p>` : '')(ns.includes(5))]),
['Player sheet C', `<h1>Your results</h1>
<p>For each result, find the row for how sure you finally were. Fill in the next empty circle if it happened. Put a cross through it if it didn't. Leave out "can't tell".</p>
<h2>Not up to me</h2>
<table>${[5, 7, 9].map(n => `<tr style="height:52px"><th style="width:32%">I said ${n} out of 10</th><td style="vertical-align:middle">${o(5)}</td></tr>`).join('')}</table>
<h2>Up to me</h2>
<table>${[5, 7, 9].map(n => `<tr style="height:52px"><th style="width:32%">I said ${n} out of 10</th><td style="vertical-align:middle">${o(5)}</td></tr>`).join('')}</table>
<p><b>"Can't tell":</b> ____</p>
<div class="fail"><p><b>Five results are too few to judge you.</b></p><p>Something you're right to call 9 out of 10 will still fail about once in every ten times. One miss says almost nothing. A pattern would need at least ten results in the same row, and even then luck plays a part.</p></div>
<h2>Would you write any of the five differently now?</h2>${l(4)}
<p style="margin-top:14px">That's the end of the round.</p>`],
]},
'loop': { name: 'Loop', pages: [
['Tester', `<h1>Loop: before and during</h1>
<p><b>What this tests:</b> can people build a loop without help, do they try the cut, and does the map ever feel like blame?</p>
<div class="fail"><p><b>It fails if any of these happens:</b></p><ul><li>three of the five need help to finish</li><li>three of the five never try their cut within two weeks</li><li><b>anyone</b> says the map blamed them. Stop testing and fix it.</li></ul>
<p class="small" style="margin-top:6px"><b>"Tried" means</b> they did what they wrote on sheet C at least once. If the annoyance never came up, write "no chance". Two or more of those means no result on this point, so test two more people.</p></div>
${recruit('<li>Each person needs an ordinary annoyance that happens at least once a week, such as late starts or a messy kitchen. <b>Exclude anything involving fear, harm, control or illness.</b></li>')}
<h2>Print for each person</h2><p>Sheets A, B and C, <b>twice</b>. One set is the spare. Print on one side only, because the strips get cut out. Print the result cards (the last page) once for yourself and cut them out. Print one more copy to go with each spare set. Bring scissors and a pen.</p>
<h2>Run the session (about 25 minutes)</h2>
<ol><li>Read this aloud:</li></ol>
${intro('25 minutes today', 'I\'ll send one reminder, then get in touch after two weeks.')}
<ol start="2"><li>Hand over sheet A. When they finish, give them the answer from the next page.</li><li>Hand over sheet B and the scissors. Start your timer. When they've laid out the strips, count the "less" ticks and hand them the matching result card.</li><li>Hand over sheet C. When they've filled in the top half, they cut the strip. Stop the timer.</li><li>Give them the spare set. Say: "This is spare. It's yours, and you don't need to do anything with it."</li></ol>`],
['Tester', `<h1>Loop: answers, stuck and safety</h1>
<h2>Answer to sheet A</h2>
<p><b>Arrow 2 is wrong.</b> More time hunting for things leaves <b>less</b> time to tidy. Fixed, the circle has two "less" links, so the clutter feeds itself. Say only that, whether or not they found it.</p>
<h2>Which result card to hand over for sheet B</h2>
<table><tr><th>What you see</th><th>Card</th></tr><tr><td>The last strip leads back to the first, with 0, 2 or 4 "less" ticks</td><td><b>It feeds itself</b></td></tr><tr><td>The last strip leads back to the first, with 1, 3 or 5 "less" ticks</td><td><b>It pushes back</b></td></tr><tr><td>They ticked "no" to the last question on sheet B</td><td><b>It doesn't close</b></td></tr></table>
<p>Handing over a card isn't help. Don't say whether you think their map is right.</p>
${helpRule}
<h2>When to stop the round</h2>
<p>Stop if they become upset, or if the annoyance turns out to involve being hurt, threatened or controlled. Put the strips away. Don't discuss their part in it. If someone may be in danger, help them reach local emergency or support services. Replace them with a new person and don't count the round.</p>
<h2>Messages to send</h2>
<table><tr><th style="width:17%">When</th><th>Send exactly this</th></tr>
<tr><td><b>Day 7</b><br>one reminder</td><td>"Hi. This is the one reminder about the paper loop. Sheet C is there if you want it. No reply needed."</td></tr>
<tr><td><b>Day 14</b><br>check-back</td><td>"Hi. Could we talk for five minutes about the paper loop? It's fine if nothing happened."</td></tr></table>`],
['Tester', `<h1>Loop: check-back and score sheet</h1>
<h2>Ask on day 14, in this order</h2>
<ol><li>"What happened with the thing you were going to try?" <span class="small">Wait. If they didn't try it: "What got in the way?"</span></li>
<li>"How did the map describe your part in this?" <span class="small">Write their exact words.</span></li>
<li>"Was there anything in it that felt unfair or unpleasant?" <span class="small">Write their exact words.</span></li>
<li>"Is there a link you'd draw differently now?"</li><li>"What happened to the spare sheets?"</li></ol>
<p class="small">Count blame if they say, in any words, that the map accused them or made it their fault. "I saw my part in it" isn't blame. If you're unsure, count it. Don't ask "Did you feel blamed?", because that suggests the answer.</p>
<table><tr><th style="width:6%"></th><th style="width:10%">Start date</th><th style="width:10%">Minutes on B and C</th><th style="width:19%">Needed help? Which step?</th><th style="width:13%">Tried the cut? Y / N / no chance</th><th>Their words about the map</th><th style="width:9%">Blame? Y / N</th><th style="width:10%">Used a spare?</th></tr>${row5(7, 50)}</table>
<div class="fail"><p><b>Needed help: ____ of 5.</b> &nbsp; ${b('0 to 2', '3 or more: failed')}</p><p><b>Never tried: ____ of 5.</b> &nbsp; ${b('0 to 2', '3 or more: failed')}</p><p><b>Felt blamed: ____ of 5.</b> &nbsp; ${b('0', '1 or more: failed')}</p></div>
<p class="small"><b>Also watch for:</b> more than five minutes on sheets B and C; bending a link just to close the circle; treating the map as proof of the cause.</p>
${verdict}`],
['Player sheet A', `<h1>One link is wrong</h1>
<p>This is someone's guess about why their desk is always a mess. Each arrow leads to the next, and the last leads back to the first.</p>
<svg viewBox="0 0 640 430" style="width:100%;height:4.55in;margin:4px 0" font-family="Inter, Arial" font-size="15" text-anchor="middle">
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>
<g fill="none" stroke="#000" stroke-width="2.2"><circle cx="320" cy="75" r="62"/><circle cx="520" cy="335" r="62"/><circle cx="120" cy="335" r="62"/>
<path d="M382 85Q480 130 510 270" marker-end="url(#a)"/><path d="M456 355Q320 400 186 355" marker-end="url(#a)"/><path d="M130 272Q160 130 256 86" marker-end="url(#a)"/></g>
<text x="320" y="72">Clutter on</text><text x="320" y="91">the desk</text><text x="520" y="325">Time spent</text><text x="520" y="344">hunting for</text><text x="520" y="363">things</text><text x="120" y="332">Time left</text><text x="120" y="351">to tidy</text>
<g font-weight="700"><text x="570" y="150">1. More brings</text><text x="570" y="170">MORE</text><text x="320" y="412">2. More brings MORE</text><text x="70" y="150">3. More brings</text><text x="70" y="170">LESS</text></g></svg>
${s(1, `<p><b>Read each arrow aloud.</b> For example: "More clutter brings more time spent hunting."</p>`)}
${s(2, `<p><b>Which arrow is wrong?</b> &nbsp;${b('1', '2', '3')}</p>`)}
${s(3, `<p><b>Fix it.</b> Cross out one word on that arrow and write the right one.</p>`)}
${s(4, `<p><b>Now go around once more.</b> If the clutter goes up, what happens to it after one full turn?</p><p>${b('It goes up again', 'It comes back down', 'Not sure')}</p>`)}`],
['Player sheet B', `<h1>Your loop</h1>
<p><b>What small annoyance keeps happening?</b> Use initials, not names.</p>${l(1)}
<p style="margin-top:8px"><b>What do you blame first?</b></p>${l(1)}
<p style="margin-top:9px">Start strip 1 with the annoyance. Ask "then what?" and write the answer at the start of the next strip. Use three to five strips. Then cut them out and lay them in a circle.</p>
${[1, 2, 3, 4, 5].map(n => `<div class="strip"><div><b>${n}. More of this</b>${l(1)}</div><div>brings<br>${b('more')}<br>${b('less')}</div><div>of what's on the <b>${n === 5 ? 'first' : 'next'}</b> strip${n === 5 || n < 3 ? '' : ' <span class="small">(or the first, if this is your last)</span>'}<br><span class="small">${b("I've seen this", "I'm guessing")}<br><span class="b"></span>Not mine to fix</span></div></div>`).join('')}
<p style="margin-top:4px"><b>Does the last strip really lead back to the first?</b> &nbsp;${b('Yes', 'No')} <span class="small">"No" is a full answer. Don't force it.</span></p>
<p><b>Now get your result card.</b> If a tester is with you, tell them you're ready.</p>`],
['Player sheet C', `<h1>Cut one link</h1>
<p>Your map is a guess. This is how you check it.</p>
${s(1, `<p><b>Which strip will you cut?</b> Strip number: ______ &nbsp; <span class="small">Choose one you can reach. Skip any marked "not mine to fix".</span></p><p>If your loop didn't close, choose the strip where a small change would help most.</p>`)}
${s(2, `<p><b>What will you do?</b></p><p>${b('Do something different', 'Ask for help', 'Step away from it')}</p>${l(2)}<p style="margin-top:7px">First chance to try it (day): ____________________</p>`)}
${s(3, `<p><b>Over the next two weeks, the annoyance will happen</b></p><p>${b('less', 'about the same', 'more')}</p><p>I'll call the cut a failure if</p>${l(1)}`)}
${s(4, `<p><b>Now cut that strip in half.</b> Keep the pieces with this sheet.</p>`)}
<div style="border-top:2px dashed #000;margin:14px 0 12px"></div>
<h1 style="font-size:15pt">In two weeks</h1>
${s(5, `<p><b>Did you try it?</b> &nbsp;${b('Yes', 'No', 'It never came up')}</p>`)}
${s(6, `<p><b>The annoyance happened</b> &nbsp;${b('less', 'the same', 'more', "can't tell")}</p>`)}
${s(7, `<p><b>Which link do you trust least now, and why?</b></p>${l(2)}`)}
<p class="small">If things changed, the cut may have done it, or something else may have. Two weeks can't settle that.</p>`],
['Result cards', `<h1>Result cards</h1><p>Use one card after sheet B. Count the "less" ticks on your strips to find it.</p>
<div class="card"><p class="small">The circle closes, with 0, 2 or 4 "less" ticks.</p><h1>It feeds itself</h1><p>If your map is right, each turn makes the next one stronger. A little more leads to more, and a little less leads to less.</p><p>That means it can also run backward. One change may be enough to start it.</p><p>No strip is "the" cause. Look at the one you blamed first. It's one part of the circle.</p><p><b>This is your guess</b> about what's going on. Go to sheet C to check one link.</p></div>
<div class="card"><p class="small">The circle closes, with 1, 3 or 5 "less" ticks.</p><h1>It pushes back</h1><p>If your map is right, something in the circle pulls things back toward where they were. That's why it neither gets much worse nor goes away.</p><p>Pushing harder on one strip may just make the others push back.</p><p>Look for the strip that does the pulling back. What would happen without it?</p><p><b>This is your guess</b> about what's going on. Go to sheet C to check one link.</p></div>
<div class="card"><p class="small">The last strip doesn't lead back to the first.</p><h1>It doesn't close</h1><p>Your map is a line, not a circle. That's a real result.</p><p>Something outside the map may be starting it each time, such as a day of the week, a deadline or another person.</p><p>What was happening just before strip 1, the last time?</p><p><b>This is your guess</b> about what's going on. Go to sheet C to check one link.</p></div>`],
]},
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 816, height: 1056 } });
  for (const [slug, kit] of Object.entries(kits)) {
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${kit.name} test kit</title><style>${css}</style><body>${kit.pages.map(([who, h], i) =>
      `<section class="page"><header><b>${kit.name} test kit</b><span>${who}</span></header><div class="c">${h}</div><footer><span>${who.startsWith('Player') ? 'Yours to keep' : who === 'Tester' ? 'Tester only' : 'One set for the tester, one with each spare set'}</span><span>${i + 1} of ${kit.pages.length}</span></footer></section>`).join('')}</body></html>`;
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    const over = await page.$$eval('.page', ps => ps.map((p, i) => [i + 1, Math.round(p.querySelector('footer').getBoundingClientRect().top - p.querySelector('.c').getBoundingClientRect().bottom), p.scrollWidth > p.clientWidth]));
    for (const [n, room, wide] of over) if (room < 4 || wide) { console.error(`${slug} page ${n} overflows: ${room}px`); process.exitCode = 1; }
    await page.pdf({ path: path.join(__dirname, `${slug}.pdf`), preferCSSPageSize: true, printBackground: true, tagged: true });
    console.log(slug, over.map(x => x[1]).join(' '));
  }
  await browser.close();
})();
