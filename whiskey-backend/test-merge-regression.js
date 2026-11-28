import { ok, strictEqual } from 'node:assert/strict';
import { mergeResearchStory, validSourceText } from './index.js';

const validStory = {
  url: 'https://example.com/article',
  title: 'Test Article',
  sourceText: 'A'.repeat(1000),
  extractionStatus: 'succeeded',
  retrievalStatus: 'succeeded',
  category: 'News',
  source: 'Example',
};

const invalidStory = {
  url: 'https://example.com/article',
  title: 'Test Article',
  sourceText: 'short',
  extractionStatus: 'failed',
  retrievalStatus: 'failed',
  category: 'News',
  source: 'Example',
};

const emptyStory = {
  url: 'https://example.com/article',
  title: 'Test Article',
  sourceText: '',
  extractionStatus: 'failed',
  retrievalStatus: 'failed',
  category: 'News',
  source: 'Example',
};

ok(validSourceText(validStory), 'valid story passes');
ok(!validSourceText(invalidStory), 'invalid story fails');
ok(!validSourceText(emptyStory), 'empty story fails');
ok(!validSourceText(null), 'null fails');
ok(!validSourceText(undefined), 'undefined fails');

const r1 = mergeResearchStory(validStory, invalidStory);
strictEqual(r1.sourceText, validStory.sourceText, 'existing valid text preserved');
strictEqual(r1.extractionStatus, 'succeeded', 'existing status preserved');

const incomingValid = { ...validStory, sourceText: 'B'.repeat(1000) };
const r2 = mergeResearchStory(validStory, incomingValid);
strictEqual(r2.sourceText, incomingValid.sourceText, 'incoming valid text wins');
strictEqual(r2.extractionStatus, 'succeeded', 'status succeeded');

const r3 = mergeResearchStory(invalidStory, emptyStory);
strictEqual(r3.sourceText, 'short', 'both invalid ? existing short preserved');

const r4 = mergeResearchStory(null, validStory);
strictEqual(r4.sourceText, validStory.sourceText, 'no existing ? incoming used');

const r5 = mergeResearchStory(validStory, emptyStory);
strictEqual(r5.sourceText, validStory.sourceText, 'existing valid preserved over empty');
strictEqual(r5.extractionStatus, 'succeeded', 'existing status preserved over empty');


// Draft fields survive merge when incoming omits them
const draftStory = {
  ...validStory,
  articleDraft: 'Draft content here',
  articleDraftTitle: 'Draft Title',
  draftStatus: 'Pending human review',
  draftNotes: 'Needs fact-checking',
  editorialStatus: 'Pending human review',
  createdAt: '2024-01-01T00:00:00.000Z',
  researchQueueStatus: 'pending-review',
};
const r6 = mergeResearchStory(draftStory, invalidStory);
strictEqual(r6.articleDraft, 'Draft content here', 'articleDraft preserved');
strictEqual(r6.articleDraftTitle, 'Draft Title', 'articleDraftTitle preserved');
strictEqual(r6.draftStatus, 'Pending human review', 'draftStatus preserved');
strictEqual(r6.draftNotes, 'Needs fact-checking', 'draftNotes preserved');
strictEqual(r6.editorialStatus, 'Pending human review', 'editorialStatus preserved');
strictEqual(r6.createdAt, '2024-01-01T00:00:00.000Z', 'createdAt preserved');
strictEqual(r6.researchQueueStatus, 'pending-review', 'researchQueueStatus not regressed');

// Legitimate status transition: existing undefined, incoming sets status
const noStatusStory = { ...validStory, researchQueueStatus: undefined };
const r7 = mergeResearchStory(noStatusStory, { ...invalidStory, researchQueueStatus: 'needs-review' });
strictEqual(r7.researchQueueStatus, 'needs-review', 'legitimate status transition allowed');

console.log('All merge regression tests passed!');

