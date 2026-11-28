import React, { useEffect, useState } from "react";
import {
  BookOpen,
  FilePlus2,
  Save,
  Trash2,
  WandSparkles
} from "lucide-react";

import type { ResearchStory } from "../research";
import {
  createEditorialBrief,
  deleteEditorialBrief,
  loadEditorialBriefs,
  loadSeriesProfiles,
  saveEditorialBrief,
  type EditorialBrief,
  type SeriesProfile
} from "../editorial";

interface EditorialBriefSectionProps {
  stories: ResearchStory[];
  selectedStoryIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onGenerate: (brief: EditorialBrief) => void;
  isGenerating?: boolean;
}

const inputClass =
  "w-full rounded-lg border border-[#dce2d9] bg-white px-4 py-3 text-sm text-[#26352f] outline-none focus:border-[#819980]";

const labelClass =
  "mb-2 block text-sm font-semibold text-[#34483e]";

export function EditorialBriefSection({
  stories,
  selectedStoryIds,
  onSelectionChange,
  onGenerate,
  isGenerating = false
}: EditorialBriefSectionProps) {
  const [briefs, setBriefs] = useState<EditorialBrief[]>([]);
  const [profiles, setProfiles] = useState<SeriesProfile[]>([]);
  const [brief, setBrief] = useState<EditorialBrief>(() => createEditorialBrief());
  const [message, setMessage] = useState("");

  useEffect(() => {
    const savedBriefs = loadEditorialBriefs();
    setBriefs(savedBriefs);
    setProfiles(loadSeriesProfiles());

    const activeBriefId = localStorage.getItem("whiskey-active-editorial-brief-v1");
    const activeBrief = savedBriefs.find((item) => item.id === activeBriefId);

    if (activeBrief) {
      setBrief({ ...activeBrief });
      onSelectionChange(activeBrief.selectedStoryIds || []);
    }
  }, []);

  const updateField = <K extends keyof EditorialBrief>(
    field: K,
    value: EditorialBrief[K]
  ) => {
    setBrief((current) => ({
      ...current,
      [field]: value
    }));
  };

  const startNewBrief = () => {
    localStorage.removeItem("whiskey-active-editorial-brief-v1");
    setBrief(createEditorialBrief({
      selectedStoryIds: selectedStoryIds
    }));
    setMessage("");
  };

  const openBrief = (id: string) => {
    const saved = briefs.find((item) => item.id === id);
    if (!saved) return;

    setBrief({ ...saved });
    localStorage.setItem("whiskey-active-editorial-brief-v1", saved.id);
    onSelectionChange(saved.selectedStoryIds || []);
    setMessage("");
  };

  const handleSave = () => {
    if (!brief.projectName.trim()) {
      setMessage("Give this project a name before saving.");
      return;
    }

    try {
      const updated = saveEditorialBrief({
        ...brief,
        selectedStoryIds
      });

      setBriefs(updated);
      localStorage.setItem("whiskey-active-editorial-brief-v1", brief.id);
      setBrief((current) => ({
        ...current,
        selectedStoryIds
      }));
      setMessage("Editorial brief saved.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save this brief."
      );
    }
  };

  const handleDelete = () => {
    if (!briefs.some((item) => item.id === brief.id)) return;

    if (!window.confirm("Delete this saved editorial brief?")) return;

    try {
      const updated = deleteEditorialBrief(brief.id);
      setBriefs(updated);
      startNewBrief();
      setMessage("Editorial brief deleted.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not delete this brief."
      );
    }
  };

  const toggleStory = (id: string) => {
    const updated = selectedStoryIds.includes(id)
      ? selectedStoryIds.filter((item) => item !== id)
      : [...selectedStoryIds, id];

    onSelectionChange(updated);
    setBrief((current) => ({
      ...current,
      selectedStoryIds: updated
    }));
  };

  const selectedProfile = profiles.find(
    (profile) => profile.id === brief.seriesProfileId
  );

  const canGenerate =
    selectedStoryIds.length >= 1 &&
    selectedStoryIds.length <= 10 &&
    !isGenerating;

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9a8150]">
              Whiskey Editorial Desk
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[#243b32]">
              Editorial Brief
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#718078]">
              Give Whiskey the direction behind the story. Choose your sources,
              establish the angle, and shape the article before drafting.
            </p>
          </div>

          <button
            type="button"
            onClick={startNewBrief}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#dce2d9] px-4 py-3 text-sm font-semibold text-[#34483e] hover:bg-[#f7f7f3]"
          >
            <FilePlus2 size={17} />
            New project
          </button>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <select
            value={briefs.some((item) => item.id === brief.id) ? brief.id : ""}
            onChange={(event) => openBrief(event.target.value)}
            className={inputClass}
          >
            <option value="">Start a new brief or open a saved project</option>
            {briefs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.projectName || "Untitled project"}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#243b32] px-5 py-3 text-sm font-semibold text-white hover:bg-[#314e41]"
          >
            <Save size={16} />
            Save brief
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={!briefs.some((item) => item.id === brief.id)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#e8d9d4] px-4 py-3 text-sm font-semibold text-[#87594e] hover:bg-[#fbf5f2] disabled:opacity-30"
          >
            <Trash2 size={16} />
            Delete
          </button>
        </div>

        {message && (
          <p role="status" className="mt-4 rounded-lg bg-[#f5f7f2] px-4 py-3 text-sm text-[#53635a]">
            {message}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6 rounded-2xl border border-[#e4e6de] bg-white p-6 md:p-8">
          <div>
            <h3 className="text-lg font-semibold text-[#243b32]">
              Shape the story
            </h3>
            <p className="mt-1 text-sm text-[#718078]">
              These instructions guide the draft. They do not replace source verification.
            </p>
          </div>

          <div>
            <label className={labelClass}>Project name</label>
            <input
              value={brief.projectName}
              onChange={(event) => updateField("projectName", event.target.value)}
              placeholder="Example: Black Friday storefront scams"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Working headline</label>
            <input
              value={brief.headline}
              onChange={(event) => updateField("headline", event.target.value)}
              placeholder="The Bait Hasn't Changed. The Store Has."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Intended audience</label>
            <input
              value={brief.audience}
              onChange={(event) => updateField("audience", event.target.value)}
              placeholder="Older adults and families"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Editorial angle</label>
            <textarea
              rows={4}
              value={brief.editorialAngle}
              onChange={(event) => updateField("editorialAngle", event.target.value)}
              placeholder="What is the central idea? What should readers understand when they finish?"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Background and historical context</label>
            <textarea
              rows={4}
              value={brief.backgroundContext}
              onChange={(event) => updateField("backgroundContext", event.target.value)}
              placeholder="Historical examples, relevant events, or context that needs researching and verification..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Writing style</label>
            <textarea
              rows={3}
              value={brief.writingStyle}
              onChange={(event) => updateField("writingStyle", event.target.value)}
              placeholder="Warm, conversational, plain English..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Series profile</label>
            <select
              value={brief.seriesProfileId}
              onChange={(event) => updateField("seriesProfileId", event.target.value)}
              className={inputClass}
            >
              <option value="">No series profile</option>
              {profiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </select>

            {selectedProfile && (
              <div className="mt-3 rounded-lg border border-[#e7e0c8] bg-[#faf7ec] p-4">
                <p className="font-semibold text-[#6d6244]">
                  {selectedProfile.name}
                </p>
                <p className="mt-1 text-sm italic text-[#82734e]">
                  {selectedProfile.tagline}
                </p>
                <p className="mt-2 text-sm leading-5 text-[#6d6244]">
                  {selectedProfile.description}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Special instructions</label>
            <textarea
              rows={4}
              value={brief.specialInstructions}
              onChange={(event) => updateField("specialInstructions", event.target.value)}
              placeholder="Specific points to cover, comparisons to explore, things to avoid..."
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-[#e4e6de] bg-white p-6">
            <div className="flex items-center gap-2">
              <BookOpen size={19} className="text-[#9a8150]" />
              <h3 className="text-lg font-semibold text-[#243b32]">
                Research sources
              </h3>
            </div>

            <p className="mt-2 text-sm leading-5 text-[#718078]">
              Select the successfully retrieved articles supporting this project.
              Choose between 1 and 10 sources.
            </p>

            <div className="mt-4 space-y-3">
              {stories.map((story) => {
                const ready =
                  story.retrievalStatus === "succeeded" &&
                  story.extractionStatus === "succeeded" &&
                  (story.sourceText || "").trim().length >= 800;

                return (
                  <label
                    key={story.id}
                    className={`flex gap-3 rounded-lg border p-3 ${
                      ready
                        ? "cursor-pointer border-[#e4e6de] hover:bg-[#f7f7f3]"
                        : "cursor-not-allowed border-[#eee9e5] bg-[#faf9f7] opacity-60"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedStoryIds.includes(story.id)}
                      disabled={
                        !ready ||
                        (!selectedStoryIds.includes(story.id) &&
                          selectedStoryIds.length >= 10)
                      }
                      onChange={() => toggleStory(story.id)}
                      className="mt-1 h-4 w-4 accent-[#243b32]"
                    />

                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#34483e]">
                        {story.title}
                      </span>
                      <span className="mt-1 block text-xs text-[#718078]">
                        {story.source} · {ready ? "Source ready" : "Source not ready"}
                      </span>
                    </span>
                  </label>
                );
              })}

              {stories.length === 0 && (
                <p className="rounded-lg bg-[#f7f7f3] p-4 text-sm text-[#718078]">
                  No research articles are currently available.
                </p>
              )}
            </div>

            <p className="mt-4 text-sm font-semibold text-[#53635a]">
              {selectedStoryIds.length} of 10 sources selected
            </p>
          </div>

          <div className="rounded-2xl border border-[#e7e0c8] bg-[#faf7ec] p-6">
            <div className="flex items-center gap-2">
              <WandSparkles size={19} className="text-[#9a8150]" />
              <h3 className="text-lg font-semibold text-[#5f543a]">
                Ready to research?
              </h3>
            </div>

            <p className="mt-2 text-sm leading-6 text-[#746847]">
              Whiskey will analyze your selected sources and prepare an evidence report. Review the findings before deciding to generate an article. Nothing is published automatically.
            </p>

            <button
              type="button"
              onClick={() => onGenerate({
                ...brief,
                selectedStoryIds
              })}
              disabled={!canGenerate}
              className="mt-5 w-full rounded-lg bg-[#243b32] px-5 py-3 font-semibold text-white hover:bg-[#314e41] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isGenerating ? "Preparing report..." : "Prepare Evidence Report"}
            </button>

            {selectedStoryIds.length > 0 && (
              <p className="mt-3 text-xs text-[#746847]">
                {selectedStoryIds.length === 1
                  ? "One source selected."
                  : `${selectedStoryIds.length} sources selected.`}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}



