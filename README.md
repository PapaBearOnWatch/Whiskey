# Whiskey
### Cybersecurity Research & Editorial Intelligence

**Whiskey 1.1.0 | Golden Age Digital Security**

Whiskey is a locally running cybersecurity research and editorial assistant designed to turn technical cybersecurity reporting into accessible, evidence-based information for everyday readers.

Its purpose is not to replace journalists, researchers, or editors. It helps organize research, retrieve source material, examine evidence, identify uncertainty, and prepare information for human review.

**Research first. Evidence before conclusions. Human judgment before publication.**


## What Whiskey Does

Whiskey brings research, source retrieval, editorial analysis, and article preparation into one desktop application.

### Research & Source Retrieval
- Collects cybersecurity reporting from approved research sources.
- Retrieves source material for further analysis.
- Maintains a local research cache.
- Supports additional web research through Tavily.

### Editorial Intelligence
- Organizes research around editorial briefs.
- Analyzes selected sources.
- Identifies supporting evidence, uncertainty, and information gaps.
- Produces structured research reports.

### Evidence-First Reporting
- Separates research reports from article drafts.
- Preserves source attribution.
- Provides a human-review checkpoint before article generation.
- Uses original source material as the factual foundation for drafts.

### Article Generation
- Uses locally hosted language models through Ollama.
- Produces accessible, educational drafts.
- Supports editorial guidance and multi-source writing.
- Keeps the human editor responsible for final review.

## The Editorial Workflow

Whiskey follows a deliberate sequence:

1. Research
2. Source Retrieval
3. Editorial Intelligence
4. Evidence Report
5. Human Review
6. Article Generation
7. Final Human Review

Research reports are not automatically converted into articles. The editor reviews the evidence before deliberately initiating article generation.


## Installation

Download the latest Windows installer from the GitHub Releases page:

https://github.com/PapaBearOnWatch/Whiskey/releases

Ollama must be installed and running, with the gemma4:e2b model available.


## Data and Configuration

Whiskey stores its local application data in:

`%APPDATA%\Whiskey`

Your research cache and application configuration are stored locally.

### Tavily API Configuration

Tavily-powered search requires an API key. You can provide it through the `TAVILY_API_KEY` environment variable or in the local configuration file:

`%APPDATA%\Whiskey\config.json`

Example configuration:

```json
{
  "tavily_api_key": "YOUR_TAVILY_API_KEY"
}
```

Keep API keys private. Never commit personal API keys or credentials to GitHub.

## Development

To run Whiskey from the source code:

```powershell
npm install
npm run desktop:dev
```

To build the Windows installer:

```powershell
npm run desktop:dist
```

## Security and Editorial Principles

Whiskey is designed around several principles:

- **Source attribution:** Research should identify where information originated.
- **Evidence before conclusions:** Reports should distinguish supporting evidence from uncertainty and missing information.
- **Human oversight:** AI-generated analysis and drafts require human review.
- **Local processing:** Language-model generation runs through a locally hosted Ollama instance.
- **Transparency:** Whiskey is an editorial aid, not an independent fact-checking authority.

AI-generated content can contain errors. Source material must be checked, claims must be evaluated, and all publication decisions remain with the human editor.

## Project Status

**Current version:** 1.1.0
**Developer:** Golden Age Digital Security
**Project:** Whiskey
**Tagline:** Cybersecurity. No chaser.

Whiskey is an actively developed project. Features and workflows may change as development continues.
