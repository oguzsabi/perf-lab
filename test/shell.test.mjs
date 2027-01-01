import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homePage, labPage } from '../lib/shell.mjs';
import { labs } from '../server.mjs';

const TOP = ['image-size', 'lcp-discovery', 'render-blocking', 'ttfb', 'long-task', 'third-party', 'unused-code', 'images-without-size'];

// The sidebar as [heading, [tab ids]] pairs. The rest of the page links to tabs too, so cut it off.
const sidebar = (page) => page.match(/<nav.*?<\/nav>/s)[0];
const groups = (page) => sidebar(page).split('<h2>').slice(1).map((part) =>
  [part.slice(0, part.indexOf('</h2>')), [...part.matchAll(/href="\/([^"]+)"/g)].map((m) => m[1])]);
const current = (page) => [...sidebar(page).matchAll(/href="\/([^"]*)" aria-current="page"/g)].map((m) => m[1]);

test('there are 24 tabs, each listed once in the table on the start page', () => {
  assert.equal(labs.length, 24);
  const table = homePage(labs).split('<h2>All problems</h2>')[1];
  assert.deepEqual([...table.matchAll(/<td><a href="\/([^"]+)"/g)].map((m) => m[1]), labs.map((l) => l.id));
});

test('Top problems comes first in the sidebar, in its own order', () => {
  for (const page of [homePage(labs), labPage(labs[0], labs, false)]) {
    assert.deepEqual(groups(page)[0], ['Top problems', TOP]);
  }
});

test('every tab stays in its own group, so only top problems are linked twice', () => {
  const [, ...own] = groups(homePage(labs));
  assert.deepEqual(own, Object.entries(Object.groupBy(labs, (l) => l.group)).map(([name, list]) => [name, list.map((l) => l.id)]));
  const links = groups(homePage(labs)).flatMap(([, ids]) => ids);
  for (const { id } of labs) assert.equal(links.filter((l) => l === id).length, TOP.includes(id) ? 2 : 1, id);
});

test('the open tab is highlighted everywhere it is listed', () => {
  for (const lab of labs) {
    assert.deepEqual(current(labPage(lab, labs, false)), Array(TOP.includes(lab.id) ? 2 : 1).fill(lab.id));
  }
  assert.deepEqual(current(homePage(labs)), ['']);
});

test('a top problem that does not exist is an error, not a missing link', () => {
  assert.throws(() => homePage(labs.filter((l) => l.id !== 'ttfb')), /ttfb/);
});
