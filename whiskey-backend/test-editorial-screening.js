import { ok, strictEqual, deepStrictEqual } from 'node:assert/strict';
import {
  parseEditorialDecision,
  defaultEditorialDecision,
  applyEditorialScreening
} from './index.js';

// --- parseEditorialDecision tests ---

const validDecision = {
  decision: 'ACCEPT',
  confidence: 0.92,
  category: 'Consumer Scams',
  reason: 'Explains bank impersonation scams with practical warning signs.',
  audienceValue: 'Helps readers recognize impersonation attempts.',
  needsFullArticle: true
};
const r1 = parseEditorialDecision(JSON.stringify(validDecision));
deepStrictEqual(r1, validDecision, 'parses valid editorial decision');

// Decision embedded in extra text
const r2 = parseEditorialDecision('Some preamble ' + JSON.stringify(validDecision) + ' some trailing text');
deepStrictEqual(r2, validDecision, 'extracts JSON from surrounding text');

// Invalid JSON
strictEqual(parseEditorialDecision('not json at all'), null, 'returns null for invalid JSON');
strictEqual(parseEditorialDecision(''), null, 'returns null for empty string');
strictEqual(parseEditorialDecision('{broken'), null, 'returns null for malformed JSON');

// Missing required fields
strictEqual(parseEditorialDecision(JSON.stringify({ decision: 'ACCEPT' })), null, 'missing confidence returns null');
strictEqual(parseEditorialDecision(JSON.stringify({ ...validDecision, confidence: 1.5 })), null, 'confidence > 1 returns null');
strictEqual(parseEditorialDecision(JSON.stringify({ ...validDecision, confidence: -0.1 })), null, 'confidence < 0 returns null');
strictEqual(parseEditorialDecision(JSON.stringify({ ...validDecision, decision: 'MAYBE' })), null, 'invalid decision returns null');
strictEqual(parseEditorialDecision(JSON.stringify({ ...validDecision, needsFullArticle: 'yes' })), null, 'needsFullArticle not boolean returns null');

// --- defaultEditorialDecision tests ---

const d1 = defaultEditorialDecision();
strictEqual(d1.decision, 'REVIEW', 'default decision is REVIEW');
strictEqual(d1.confidence, 0.5, 'default confidence is 0.5');
strictEqual(d1.needsFullArticle, true, 'default needs full article');
ok(d1.reason.includes('could not be completed'), 'default reason mentions screening unavailable');
ok(d1.audienceValue.includes('human editor'), 'default audience value mentions human editor');

const d2 = defaultEditorialDecision('Ollama connection refused');
strictEqual(d2.decision, 'REVIEW', 'error default is REVIEW');
ok(d2.reason.includes('Ollama connection refused'), 'error default includes error message');
ok(d2.editorialScreeningError === 'Ollama connection refused', 'error default stores screening error');

const d3 = defaultEditorialDecision(null);
ok(d3.editorialScreeningError === null, 'null error stores null screening error');

// --- applyEditorialScreening tests ---

const candidateStories = [
  {
    id: 'test-1',
    title: 'How to Recognize Bank Impersonation Scams',
    url: 'https://www.ftc.gov/consumer-alerts/bank-impersonation',
    source: 'FTC',
    publishedAt: '2024-01-15T00:00:00Z',
    summary: 'Criminals impersonate bank representatives to steal account credentials. Learn the warning signs.',
    sourceText: 'A'.repeat(1000),
    extractionStatus: 'succeeded',
    retrievalStatus: 'succeeded',
    researchQueueStatus: 'pending-review',
    collectedAt: new Date().toISOString()
  },
  {
    id: 'test-2',
    title: 'Industrial Control System Advisory for Power Plants',
    url: 'https://www.cisa.gov/news-events/ics-advisories/icssa-2024-001',
    source: 'CISA',
    publishedAt: '2024-01-10T00:00:00Z',
    summary: 'Technical advisory about ICS vulnerabilities in industrial power systems.',
    sourceText: 'B'.repeat(1000),
    extractionStatus: 'succeeded',
    retrievalStatus: 'succeeded',
    researchQueueStatus: 'pending-review',
    collectedAt: new Date().toISOString()
  }
];

const screened = await applyEditorialScreening(candidateStories);
ok(screened.length > 0, 'screening returns at least some stories');
ok(screened.length <= candidateStories.length, 'screening may filter out REJECTed stories');

for (const story of screened) {
  ok(story.editorialDecision, 'story has editorialDecision: ' + story.id);
  ok(['ACCEPT', 'REVIEW', 'REJECT'].includes(story.editorialDecision), 'valid decision value: ' + story.id);
  ok(typeof story.editorialConfidence === 'number', 'story has editorialConfidence: ' + story.id);
  ok(story.editorialConfidence >= 0 && story.editorialConfidence <= 1, 'confidence in range: ' + story.id);
  ok(story.editorialScreenedAt, 'story has editorialScreenedAt: ' + story.id);
  ok(story.editorialReason, 'story has editorialReason: ' + story.id);
  ok(story.editorialCategory, 'story has editorialCategory: ' + story.id);
  ok(story.editorialAudienceValue, 'story has editorialAudienceValue: ' + story.id);
  ok(story.editorialNeedsFullArticle !== undefined, 'story has editorialNeedsFullArticle: ' + story.id);
  // REVIEW stories should have needs-review status
  if (story.editorialDecision === 'REVIEW') {
    strictEqual(story.researchQueueStatus, 'needs-review', 'REVIEW stories get needs-review: ' + story.id);
  }
  // ACCEPT stories should have pending-review status
  if (story.editorialDecision === 'ACCEPT') {
    strictEqual(story.researchQueueStatus, 'pending-review', 'ACCEPT stories get pending-review: ' + story.id);
  }
}

console.log('All editorial screening tests passed!');
