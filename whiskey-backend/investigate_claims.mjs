import { searchTavily } from './tavily.js';

async function runInvestigation() {
  const claims = [
    {
      id: 'A',
      queries: [
        'Microsoft Power BI "Download Reference" button ScreenConnect phishing',
        'ScreenConnect unauthorized installation Power BI phishing alert',
        'power bi reference verification form scam screenconnect'
      ]
    },
    {
      id: 'B',
      queries: [
        'fake bank support chat AnyDesk scam',
        'bank support chat AnyDesk access code scam',
        'AnyDesk scam bank support chat'
      ]
    }
  ];

  const results = {};

  for (const claim of claims) {
    console.log(`Investigating Claim ${claim.id}...`);
    const claimResults = [];
    for (const query of claim.queries) {
      try {
        const results = await searchTavily(query);
        claimResults.push(...results);
      } catch (err) {
        console.error(`Error querying ${query}: ${err.message}`);
      }
    }
    results[claim.id] = claimResults;
  }

  console.log(JSON.stringify(results, null, 2));
}

runInvestigation().catch(err => {
  console.error(err);
  process.exit(1);
});
