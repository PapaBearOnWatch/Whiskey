import React, { useState } from 'react';

/**
 * NewInvestigation component for the Fact Check & Verify workspace.
 * Allows users to submit a URL or a text-based claim for investigation.
 */
export const NewInvestigation: React.FC = () => {
  const [investigationData, setInvestigationData] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [claim, setClaim] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setInvestigationData(null);

    try {
      const response = await fetch('http://127.0.0.1:3002/api/investigate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ claim, sourceUrl }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to submit investigation');
      }

      const data = await response.json();
      setInvestigationData(data);
    } catch (err: any) {
      setError(err.message);
      console.error('Investigation error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6 text-[#26352f]">New Investigation</h1>
      <p className="mb-8 text-[#718078]">
        Enter a claim or a URL to begin a fact-checking investigation.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-[#718078] mb-2">
              Claim Text
            </label>
            <textarea
              className="w-full p-3 border border-[#dce2d9] rounded-lg focus:ring-2 focus:ring-[#243b32] focus:border-transparent"
              rows={6}
              placeholder="e.g., 'The moon is made of green cheese'"
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#718078] mb-2">
              Source URL (Optional)
            </label>
            <input
              type="url"
              className="w-full p-3 border border-[#dce2d9] rounded-lg focus:ring-2 focus:ring-[#243b32] focus:border-transparent"
              placeholder="https://example.com"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-[#243b32] text-white px-6 py-3 rounded-lg font-semibold hover:bg-[#1e2f2a] disabled:bg-[#a1b3ad]"
        >
          {isSubmitting ? 'Processing...' : 'Start Investigation'}
        </button>
      </form>

      {error && (
        <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {investigationData?.investigationResults && (
        <div className="mt-12 space-y-8">
          <h2 className="text-2xl font-bold text-[#26352f]">Investigation Results</h2>
          <div className="grid grid-cols-1 gap-8">
            {investigationData.investigationResults.map((res, index) => (
              <div key={index} className="p-6 border border-[#dce2d9] rounded-xl bg-[#f9fbf9]">
                <h3 className="text-xl font-bold text-[#243b32] mb-4">
                  Claim: {res.claim}
                </h3>
                <div className="flex items-center mb-4">
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                    res.verdict === 'Verified' ? 'bg-green-100 text-green-800' :
                    res.verdict === 'False' ? 'bg-red-100 text-red-800' :
                    res.verdict === 'Unverified' ? 'bg-gray-100 text-gray-800' :
                    'bg-blue-100 text-blue-800'
                  }`}>
                    {res.verdict}
                  </span>
                </div>
                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-[#26352f]">Explanation</h4>
                    <p className="text-[#718078]">{res.explanation}</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-semibold text-[#26352f]">Supporting Evidence</h4>
                      <p className="text-sm text-[#718078]">{res.supporting_evidence || 'None'}</p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-[#26352f]">Contradicting Evidence</h4>
                      <p className="text-sm text-[#718078]">{res.contradicting_evidence || 'None'}</p>
                    </div>
                  </div>
                  {res.uncertainty && (
                    <div>
                      <h4 className="font-semibold text-[#26352f]">Uncertainty</h4>
                      <p className="text-sm text-[#718078]">{res.uncertainty}</p>
                    </div>
                  )}
                                    <div className="mt-4">
                                      <h4 className="font-semibold text-[#26352f]">Sources</h4>
                                      <div className="flex flex-wrap gap-2 mt-2">
                                        {res.source_links && res.source_links.length > 0 ? (
                                          res.source_links.map((link: string, i: number) => (
                                            <a
                                              key={i}
                                              href={link}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-sm text-[#718078] hover:underline"
                                            >
                                              {link}
                                            </a>
                                          ))
                                        ) : (
                                          <p className="text-sm text-[#718078]">None</p>
                                        )}
                                      </div>
                                    </div>

                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
