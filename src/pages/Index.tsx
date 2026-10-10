import React, { useState } from "react";

const categories = [
  "Scams & Fraud",
  "Online Safety",
  "Privacy & Security",
  "AI Literacy",
  "Family Digital Safety",
];

const initialArticles = [
  {
    title: "Recognizing Phishing Messages",
    category: "Scams & Fraud",
    status: "Needs Review",
    source: "Source verification pending",
  },
  {
    title: "Making Sense of AI-Generated Content",
    category: "AI Literacy",
    status: "Draft",
    source: "Research needed",
  },
  {
    title: "A Family Guide to Stronger Passwords",
    category: "Online Safety",
    status: "In Progress",
    source: "Sources to be added",
  },
];

export default function Index() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [articles, setArticles] = useState(initialArticles);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");

  const navigation = [
    { name: "Dashboard", icon: "⌂" },
    { name: "Research Queue", icon: "◎" },
    { name: "Article Drafts", icon: "▤" },
    { name: "Source Verification", icon: "✓" },
    { name: "Categories", icon: "▦" },
    { name: "Settings", icon: "⚙" },
  ];

  const filteredArticles = articles.filter((article) => {
    const matchesSearch = article.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === "All Categories" ||
      article.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const updateStatus = (index: number) => {
    setArticles((current) =>
      current.map((article, i) =>
        i === index
          ? {
              ...article,
              status:
                article.status === "Needs Review"
                  ? "Approved"
                  : "Needs Review",
            }
          : article
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f7f3] text-[#26352f] md:flex">
      <aside className="flex w-full flex-col bg-[#243b32] text-white md:min-h-screen md:w-64 md:shrink-0">
        <div className="border-b border-white/10 px-6 py-7">
          <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d8bd82]">
            Golden Age
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Research Desk
          </h1>
          <p className="mt-2 text-sm text-white/65">
            Knowledge. Clarity. Protection.
          </p>
        </div>

        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-col md:overflow-visible">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => setActivePage(item.name)}
              className={`flex shrink-0 items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition ${
                activePage === item.name
                  ? "bg-[#d8bd82] font-semibold text-[#243b32]"
                  : "text-white/80 hover:bg-white/10"
              }`}
            >
              <span className="w-5 text-center text-lg">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="mt-auto hidden border-t border-white/10 p-5 text-xs leading-5 text-white/60 md:block">
          <p className="font-semibold text-white/85">
            Golden Age Digital Security
          </p>
          <p className="mt-1">Helping families navigate technology safely.</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-7 md:px-10 md:py-10">
        <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-sm text-[#738078]">
              Golden Age Digital Security / {activePage}
            </p>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              {activePage === "Dashboard"
                ? "Good to see you."
                : activePage}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#69766e]">
              {activePage === "Dashboard"
                ? "Your home base for researching, organizing, and preparing helpful digital safety articles."
                : `Manage your ${activePage.toLowerCase()} in one place.`}
            </p>
          </div>

          <div className="rounded-full border border-[#dce2d9] bg-white px-4 py-2 text-xs font-medium text-[#53665a]">
            LOCAL WORKSPACE
          </div>
        </header>

        {activePage === "Dashboard" && (
          <>
            <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Articles in Workspace",
                  value: articles.length,
                  detail: "Sample articles",
                },
                {
                  label: "Awaiting Review",
                  value: articles.filter((a) => a.status === "Needs Review")
                    .length,
                  detail: "Require your attention",
                },
                {
                  label: "Categories",
                  value: categories.length,
                  detail: "Topics we cover",
                },
                {
                  label: "Published",
                  value: 0,
                  detail: "Nothing published yet",
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-[#e4e6de] bg-white p-5"
                >
                  <p className="text-sm text-[#718078]">{card.label}</p>
                  <p className="my-3 text-4xl font-semibold">{card.value}</p>
                  <p className="text-xs text-[#89948c]">{card.detail}</p>
                </div>
              ))}
            </section>

            <section className="mb-8 overflow-hidden rounded-2xl bg-[#e8eee5]">
              <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#687d69]">
                    The mission
                  </p>
                  <h3 className="max-w-xl text-2xl font-semibold leading-snug">
                    Turn confusing technology news into practical guidance
                    people can trust.
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-[#627166]">
                    Collect useful stories, check the evidence, and prepare
                    clear articles for your review before anything reaches
                    your website.
                  </p>
                </div>
                <div className="flex h-24 w-24 items-center justify-center rounded-full border border-[#c7d5c4] bg-white/70 text-5xl text-[#526c54]">
                  ✳
                </div>
              </div>
            </section>

            <section className="mb-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold">Research categories</h3>
                  <p className="mt-1 text-sm text-[#78847c]">
                    Keep your research focused on the people you help.
                  </p>
                </div>
                <button
                  onClick={() => setActivePage("Categories")}
                  className="text-sm font-semibold text-[#46654f] hover:underline"
                >
                  View categories →
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {categories.map((category, index) => (
                  <button
                    key={category}
                    onClick={() => {
                      setSelectedCategory(category);
                      setActivePage("Article Drafts");
                    }}
                    className="rounded-xl border border-[#e4e6de] bg-white p-4 text-left transition hover:border-[#9caf9b] hover:shadow-sm"
                  >
                    <span className="mb-3 block text-xl text-[#72886f]">
                      {["◇", "⌁", "◈", "✳", "⌂"][index]}
                    </span>
                    <span className="font-medium">{category}</span>
                    <span className="mt-2 block text-xs text-[#8a958d]">
                      Explore related articles →
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {activePage === "Article Drafts" && (
          <section className="mb-8 rounded-2xl border border-[#e4e6de] bg-white p-5 md:p-7">
            <h3 className="text-xl font-semibold">Article drafts</h3>
            <p className="mt-2 text-sm leading-6 text-[#78847c]">
              These are sample records. Research and publishing connections
              have not been added yet.
            </p>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search article titles..."
                className="rounded-lg border border-[#dce2d9] px-4 py-3 text-sm outline-none focus:border-[#819980]"
              />
              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                className="rounded-lg border border-[#dce2d9] bg-white px-4 py-3 text-sm outline-none focus:border-[#819980]"
              >
                <option>All Categories</option>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </div>

            <div className="mt-5 space-y-3">
              {filteredArticles.map((article) => {
                const articleIndex = articles.indexOf(article);

                return (
                  <div
                    key={article.title}
                    className="rounded-xl border border-[#e7e9e3] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h4 className="font-semibold">{article.title}</h4>
                        <p className="mt-1 text-xs text-[#7b887e]">
                          {article.category}
                        </p>
                        <p className="mt-3 text-xs text-[#89948c]">
                          {article.source}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#edf1e9] px-3 py-1 text-xs text-[#536b54]">
                        {article.status}
                      </span>
                    </div>
                    <button
                      onClick={() => updateStatus(articleIndex)}
                      className="mt-4 rounded-lg border border-[#dce2d9] px-3 py-2 text-xs font-medium hover:bg-[#f5f7f2]"
                    >
                      {article.status === "Needs Review"
                        ? "Mark as approved"
                        : "Return to review"}
                    </button>
                  </div>
                );
              })}

              {filteredArticles.length === 0 && (
                <p className="py-6 text-sm text-[#78847c]">
                  No articles match those filters.
                </p>
              )}
            </div>
          </section>
        )}

        {activePage === "Research Queue" && (
          <section className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
            <h3 className="text-xl font-semibold">Research queue</h3>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#718078]">
              This is where incoming news stories and useful resources will
              appear once source collection is connected.
            </p>
            <div className="mt-6 rounded-xl border border-dashed border-[#cbd5c8] bg-[#fafbf8] p-6">
              <p className="font-medium">No live sources connected yet</p>
              <p className="mt-2 text-sm leading-6 text-[#78847c]">
                The next development step is to connect free news feeds and
                source links. Nothing is being scanned automatically yet.
              </p>
            </div>
          </section>
        )}

        {activePage === "Source Verification" && (
          <section className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
            <h3 className="text-xl font-semibold">Source verification</h3>
            <p className="mt-3 text-sm leading-6 text-[#718078]">
              Before an article is approved, its important claims should be
              checked against reliable sources.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[
                ["1. Find the original", "Locate the original announcement, report, or advisory."],
                ["2. Cross-check claims", "Compare details with authoritative and independent sources."],
                ["3. Record the evidence", "Keep source links with the draft for your review."],
              ].map(([title, description]) => (
                <div key={title} className="rounded-xl bg-[#f5f7f2] p-5">
                  <h4 className="font-semibold">{title}</h4>
                  <p className="mt-2 text-sm leading-6 text-[#718078]">
                    {description}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-[#89948c]">
              These are planned review steps, not automated checks yet.
            </p>
          </section>
        )}

        {activePage === "Categories" && (
          <section className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
            <h3 className="text-xl font-semibold">Research categories</h3>
            <div className="mt-5 space-y-3">
              {categories.map((category) => (
                <div
                  key={category}
                  className="rounded-lg border border-[#e7e9e3] px-4 py-4"
                >
                  {category}
                </div>
              ))}
            </div>
          </section>
        )}

        {activePage === "Settings" && (
          <section className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
            <h3 className="text-xl font-semibold">Workspace settings</h3>
            <p className="mt-3 text-sm leading-6 text-[#718078]">
              This initial version uses sample information stored in the
              running page. Persistent storage, source feeds, and Wix
              integration will be configured separately.
            </p>
            <div className="mt-5 rounded-xl bg-[#f5f7f2] p-5 text-sm leading-6 text-[#657469]">
              Your rule: no article should be published without your approval.
              That principle will guide the publishing workflow.
            </div>
          </section>
        )}

        <footer className="mt-10 border-t border-[#e1e5dd] pt-5 text-xs leading-5 text-[#89948c]">
          Golden Age Digital Security · Research assistance, with human review
          before publication.
        </footer>
      </main>
    </div>
  );
}