import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

type Tool = { id: string; name: string; wall: number; master: string; parts?: Tool[] };
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const window: Record<string, unknown> = {};
const context = vm.createContext({ window });
for (const file of ['masters', 'tools']) vm.runInContext(read(`public/thinking-room/${file}.js`), context);
const { TOOLS, CALLED, draw, setOut } = window.RoomTools as {
  TOOLS: Tool[]; CALLED: Record<string, string[]>; draw: (tool: Tool, night: boolean, moment?: number, part?: Tool) => string; setOut: (date: Date) => Tool[];
};

test('the room holds the nine finished games, and the app opens each one', () => {
  assert.deepEqual([...TOOLS].map((tool) => tool.id).sort(), ['bridge', 'caliper', 'chairs', 'crucible', 'fuse', 'ladder', 'loop', 'scale', 'sieve']);
  const frame = read('src/components/Exercises/ThinkingRoomFrame.tsx');
  for (const tool of TOOLS) assert.ok(frame.includes(`'noesis-room:open-${tool.id}'`), tool.id);
});

test('every tool draws at rest and all through its movement, by day and by night', () => {
  for (const tool of TOOLS) for (const part of tool.parts ?? [tool]) for (const night of [false, true]) for (const moment of [undefined, 0, .3, .5, .7, 1]) {
    const art = draw(tool, night, moment, part);
    assert.ok(art.length > 200 && !/NaN|undefined/.test(art), `${tool.id} at ${moment}`);
  }
});

test('the page draws from the same masters as the rest of the app', () => {
  assert.equal(read('public/thinking-room/masters.js'), read('prototypes/instruments/masters.js'), 'run python3 -I prototypes/instruments/copy-to-room.py');
});

test('lines from the tools that left still say where they came from', () => {
  assert.equal(Object.keys(CALLED).length, 18);
  assert.equal(CALLED.veil[0], 'The veil');
  assert.equal(CALLED.order[0], 'The order trap');
  assert.equal(CALLED.distill[0], 'The caliper');
});

test('each day sets out three different tools, and over time all nine', () => {
  const seen = new Set<string>();
  for (let day = 0; day < 48; day++) {
    const three = [...setOut(new Date(2026, 0, 1 + day, 12))];
    assert.equal(new Set(three.map((tool) => tool.wall)).size, 3);
    assert.deepEqual(three.map((tool) => tool.id), [...setOut(new Date(2026, 0, 1 + day, 23))].map((tool) => tool.id));
    three.forEach((tool) => seen.add(tool.id));
  }
  assert.equal(seen.size, 9);
});
