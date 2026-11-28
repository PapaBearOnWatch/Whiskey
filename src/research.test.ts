import { ok, strictEqual, deepStrictEqual } from 'node:assert/strict';
import type { ResearchStory } from './research.ts';
import { sortResearchStories, sortResearchStoriesOldestFirst } from './research.ts';

const makeStory = (title: string, collectedAt?: string): ResearchStory => ({
  id: `story-${title.toLowerCase().replace(/\s+/g, '-')}`,
  url: `https://example.com/${title.toLowerCase().replace(/\s+/g, '-')}`,
  title,
  publishedAt: '2024-01-01T00:00:00Z',
  summary: '',
  collectedAt,
  source: 'Example',
  category: 'News',
});

// most-recent: newest first by collectedAt
const stories = [
  makeStory('Oldest', '2024-01-01T00:00:00Z'),
  makeStory('Newest', '2024-06-01T00:00:00Z'),
  makeStory('Middle', '2024-03-01T00:00:00Z'),
];

const sorted = sortResearchStories(stories, 'most-recent');
strictEqual(sorted[0].title, 'Newest', 'newest first');
strictEqual(sorted[1].title, 'Middle', 'middle second');
strictEqual(sorted[2].title, 'Oldest', 'oldest last');

// missing/invalid dates last
const withMissing = [
  makeStory('No Date'),
  makeStory('Has Date', '2024-06-01T00:00:00Z'),
  makeStory('Bad Date', 'not-a-date'),
];
const sortedMissing = sortResearchStories(withMissing, 'most-recent');
strictEqual(sortedMissing[0].title, 'Has Date', 'dated story first');
ok(sortedMissing[1].title === 'No Date' || sortedMissing[1].title === 'Bad Date', 'invalid dates after valid');
strictEqual(sortedMissing[2].title, 'No Date' === sortedMissing[1].title ? 'Bad Date' : 'No Date', 'both invalid last');

// tie-break by title ascending
const sameDate = [
  makeStory('Zebra', '2024-06-01T00:00:00Z'),
  makeStory('Apple', '2024-06-01T00:00:00Z'),
  makeStory('Mango', '2024-06-01T00:00:00Z'),
];
const sortedTie = sortResearchStories(sameDate, 'most-recent');
strictEqual(sortedTie[0].title, 'Apple', 'alphabetical tie-break');
strictEqual(sortedTie[1].title, 'Mango', 'alphabetical tie-break');
strictEqual(sortedTie[2].title, 'Zebra', 'alphabetical tie-break');

// oldest-first
const sortedOldest = sortResearchStoriesOldestFirst(stories);
strictEqual(sortedOldest[0].title, 'Oldest', 'oldest first');
strictEqual(sortedOldest[2].title, 'Newest', 'newest last');

// original array not modified
const originalOrder = stories.map(s => s.title);
sortResearchStories(stories, 'most-recent');
deepStrictEqual(stories.map(s => s.title), originalOrder, 'original array not modified');

console.log('All sort regression tests passed!');
