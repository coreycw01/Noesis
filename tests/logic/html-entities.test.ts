import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeHtmlEntities, plainTextFromHtml } from '../../src/lib/html-entities';

test('formatted writing becomes its words, with entities read once', () => {
  assert.equal(plainTextFromHtml('<p>Care &amp; attention</p><p>It&#39;s &quot;here&quot;,&nbsp;now</p>'), 'Care & attention\nIt\'s "here", now');
  // Written as text, it stays text: neither markup nor an entity to read again.
  assert.equal(plainTextFromHtml('<p>&amp;lt;b&amp;gt;</p>'), '&lt;b&gt;');
  assert.equal(plainTextFromHtml('<p>Use &lt;b&gt; for bold</p>'), 'Use <b> for bold');
  assert.equal(plainTextFromHtml(undefined), '');
});

test('numeric entities are read once, and ones that mean nothing are left alone', () => {
  assert.equal(decodeHtmlEntities('&#8217;&#x2019;&#x1F600;&#160;'), '’’😀 ');
  assert.equal(decodeHtmlEntities('&#38;lt; &#x26;amp;'), '&lt; &amp;');
  for (const odd of ['&#0;', '&#xD800;', '&#99999999999;', '&constructor;', '&unknown;', 'R&D; A & B']) assert.equal(decodeHtmlEntities(odd), odd);
});
