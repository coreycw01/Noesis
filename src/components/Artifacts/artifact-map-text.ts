/* Widths of the words on the map, so each name is given exactly the room it needs. */

import { cutText } from '@/lib/artifact-map-labels';

const widths = new Map<string, number>();
let pen: CanvasRenderingContext2D | null | undefined;

/** Fonts arrive after the first paint, and every width measured before then is wrong. */
export const forgetWidths = () => widths.clear();

function widthOf(text: string, font: string) {
  const key = `${font}|${text}`;
  let width = widths.get(key);
  if (width === undefined) {
    pen ??= document.createElement('canvas').getContext('2d');
    if (pen) pen.font = font;
    width = pen ? pen.measureText(text).width : text.length * 7;
    widths.set(key, width);
  }
  return width;
}

/** One line in capitals with `spacing` after each letter, as the names of skies are set. */
export function spacedCapitals(name: string, font: string, spacing: number, room: number) {
  const measure = (text: string) => widthOf(text.toUpperCase(), font) + text.length * spacing;
  const text = cutText(name, room, measure);
  return { text, width: Math.ceil(measure(text)) };
}

/** Breaks a name into at most `most` lines no wider than `room`, cutting what is left over. */
export function wrapText(text: string, font: string, room: number, most = 2): { lines: string[]; width: number } {
  const lines: string[] = [];
  let line = '';
  const words = text.trim().split(/\s+/);
  for (let index = 0; index < words.length; index += 1) {
    const next = line ? `${line} ${words[index]}` : words[index];
    if (!line || widthOf(next, font) <= room) { line = next; continue; }
    if (lines.length === most - 1) { line = [line, ...words.slice(index)].join(' '); break; }
    lines.push(line);
    line = words[index];
  }
  lines.push(line);
  const fitted = lines.map((each) => cutText(each, room, (part) => widthOf(part, font)));
  return { lines: fitted, width: Math.ceil(Math.max(...fitted.map((each) => widthOf(each, font)))) + 1 };
}
