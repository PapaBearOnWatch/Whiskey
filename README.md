Whiskey
Cybersecurity Research & Editorial Intelligence
Whiskey 1.1.0 | Golden Age Digital Security

Whiskey is a locally running cybersecurity research and editorial assistant designed to turn technical cybersecurity reporting into accessible, evidence-based information for everyday readers.

Its purpose is not to replace journalists, researchers, or editors. It helps organize research, retrieve source material, examine evidence, identify uncertainty, and prepare information for human review.

Research first. Evidence before conclusions. Human judgment before publication.
What Whiskey Does
Whiskey brings research, source retrieval, editorial analysis, and article preparation into one desktop application.
Research & Source Retrieval
- Collects cybersecurity reporting from approved research sources.
- Retrieves original source material for further analysis.
- Maintains a local research cache.
- Supports manual article submissions.
- Provides additional web research through Tavily.
Editorial Intelligence
- Organizes research around editorial briefs.
- Analyzes selected sources.
- Identifies supporting evidence, uncertainty, and information gaps.
- Produces structured research reports.
- Supports investigation of individual factual claims.
Evidence-First Reporting
- Separates research reports from article drafts.
- Preserves source attribution.
- Provides a human-review checkpoint before article generation.
- Uses original source material as the factual foundation for drafts.
Article Generation
- Uses locally hosted language models through Ollama.
- Produces accessible, educational drafts.
- Supports editorial guidance and multi-source writing.
- Keeps the human editor responsible for final review.
The Editorial Workflow
Whiskey follows a deliberate sequence:
1. Research
2. Source Retrieval
3. Editorial Intelligence
4. Evidence Report
5. Human Review
6. Article Generation
7. Final Human Review
Research reports are not automatically converted into articles. The editor reviews the evidence before deliberately initiating article generation.
Technology Stack
Component	Technology
Desktop application	Electron
Frontend	React
Build tooling	Vite
Backend services	Node.js
Language model runtime	Ollama
Language model	Gemma 4 e2b
Research search	Tavily
HTML extraction	Cheerio
URL and IP validation	ipaddr.js
HTTP networking	Undici
Desktop packaging	electron-builder


Application Architecture
Whiskey uses a desktop architecture with separate backend services.

Desktop Application
- Electron manages the application lifecycle.
- React provides the user interface.
- A restricted preload bridge exposes approved desktop functionality.
- Application data is maintained in the user's local application data directory.
Research Service
- Collects and retrieves cybersecurity reporting.
- Maintains the research cache.
- Performs editorial screening.
- Supports source searches and claim investigations.
Generation Service
- Communicates with the local Ollama runtime.
- Produces AI-assisted educational drafts.
- Keeps generated content separate from original research material.
Local AI Processing

Whiskey uses a locally hosted language model for editorial screening and article generation. Tavily provides optional external research capabilities.
Development Highlights
Whiskey represents practical experience working across several areas of software development and cybersecurity:
- Building a Windows desktop application with Electron.
- Developing frontend components with React.
- Creating and integrating Node.js backend services.
- Implementing source retrieval and URL validation.
- Working with DNS and IP address validation.
- Integrating locally hosted language models.
- Managing persistent application data.
- Designing research workflows with human review checkpoints.
- Developing automated tests for backend and desktop functionality.
Testing and Validation
Whiskey includes dedicated test suites covering application behavior, research workflows, and desktop lifecycle operations.

Testing includes:
- Network protection and URL validation.
- Approved-source and article retrieval.
- Research cache and draft persistence.
- Editorial screening.
- Desktop startup and shutdown.
- Application data preservation.
- Renderer isolation and navigation.
- Service availability and communication.
The desktop lifecycle suite includes scenarios covering fresh installation, application restart, existing user data, occupied service ports, single-instance behavior, and renderer isolation.
Running Tests
From the project root:
npm run test:security
npm run test:backend
npm run test:desktop

Installation
Download the latest Windows installer from the GitHub Releases page:

Whiskey Releases
Requirements
- Windows 10 or later.
- Ollama installed and running.
- The gemma4:e2b model available through Ollama.
- Internet connectivity for external research and source retrieval.
First Launch
1. Install and launch Whiskey.
2. Ensure Ollama is running.
3. Confirm the required model is available.
4. Configure a Tavily API key if additional web research is desired.
Data and Configuration
Whiskey stores its local application data in:

%APPDATA%\Whiskey

Research data and application configuration are maintained locally.
Tavily API Configuration
Tavily-powered search requires an API key. You can provide it through the TAVILY_API_KEY environment variable or in the local configuration file:

%APPDATA%\Whiskey\config.json

Example configuration:
{
  "tavily_api_key": "YOUR_TAVILY_API_KEY"
}

Keep API keys private. Never commit personal API keys or credentials to GitHub.
Development Setup
To run Whiskey from the source code:
npm install
npm run desktop:dev

To build the Windows installer:
npm run desktop:dist

Security and Editorial Principles
Whiskey is designed around several principles:
- Source attribution: Research should identify where information originated.
- Evidence before conclusions: Reports should distinguish supporting evidence from uncertainty and missing information.
- Human oversight: AI-generated analysis and drafts require human review.
- Local processing: Language-model generation runs through a locally hosted Ollama instance.
- Transparency: Whiskey is an editorial aid, not an independent fact-checking authority.
AI-generated content can contain errors. Source material must be checked, claims must be evaluated, and all publication decisions remain with the human editor.
Project Information
	
Project	Whiskey
Developer	Golden Age Digital Security
Version	1.1.0
Platform	Windows
Status	Actively developed
License	See repository for licensing information


About Golden Age Digital Security
Whiskey is an independent project developed under Golden Age Digital Security (GADS).

GADS focuses on practical cybersecurity education, research, and helping people better understand the technology they use every day.

The philosophy behind both projects is the same:

Understand the risk. Examine the evidence. Make informed decisions.
Whiskey — Cybersecurity. No chaser.