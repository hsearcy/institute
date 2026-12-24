import type {
  CurriculumGraphDetail,
  CurriculumSource,
  CurriculumSubgraph,
  GenerateGraphRequest,
  GenerateSubgraphRequest,
} from "@institute/shared";

type DepthOption = "intro" | "undergrad" | "advanced";

export type KnowledgeGraphModalOpts =
  | {
      mode: "create_graph";
      onGenerateGraph: (
        req: GenerateGraphRequest,
      ) => Promise<{ graph: CurriculumGraphDetail }>;
      onIngestFile?: (path: string) => Promise<{ label: string; content: string }>;
      onCreated: (graph: CurriculumGraphDetail) => void;
      onClose?: () => void;
    }
  | {
      mode: "generate_subgraph";
      graphId: string;
      graphTitle: string;
      subgraph: CurriculumSubgraph;
      prereqTitles?: string[];
      onGenerateSubgraph: (
        graphId: string,
        subgraphId: string,
        req: GenerateSubgraphRequest,
      ) => Promise<{
        graph: CurriculumGraphDetail;
        subgraph: CurriculumSubgraph;
        addedTopics: number;
        addedItems: number;
      }>;
      onIngestFile?: (path: string) => Promise<{ label: string; content: string }>;
      onGenerated: (result: {
        graph: CurriculumGraphDetail;
        subgraph: CurriculumSubgraph;
        addedTopics: number;
        addedItems: number;
      }) => void;
      onClose?: () => void;
    };

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const DEPTH_META: Array<{ id: DepthOption; label: string; hint: string }> = [
  { id: "intro", label: "Intro", hint: "Core mental models and terms" },
  { id: "undergrad", label: "Undergrad", hint: "Mechanisms, pathways, and reasoning" },
  { id: "advanced", label: "Advanced", hint: "Deep synthesis and edge cases" },
];

export function openKnowledgeGraphModal(
  container: HTMLElement,
  opts: KnowledgeGraphModalOpts,
): () => void {
  const existing = container.querySelector("[data-kg-modal-backdrop]");
  if (existing) existing.remove();

  const backdrop = el("div", "iw-customize-backdrop iw-kg-backdrop");
  backdrop.setAttribute("data-kg-modal-backdrop", "true");

  const card = el("div", "iw-customize-card iw-kg-modal");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");

  const isSubgraph = opts.mode === "generate_subgraph";

  // Header
  const head = el("div", "iw-customize-head iw-kg-head");
  const headText = el("div", "iw-kg-head-text");
  headText.appendChild(
    el(
      "div",
      "iw-kg-eyebrow",
      isSubgraph ? `${opts.graphTitle} · Subgraph Builder` : "Custom Knowledge Graph",
    ),
  );
  headText.appendChild(
    el(
      "h3",
      "iw-section-heading iw-kg-title",
      isSubgraph ? `Generate ${opts.subgraph.title}` : "Build a New Topic Graph",
    ),
  );
  const closeBtn = el("button", "iw-math-mini-btn", "Close") as HTMLButtonElement;
  closeBtn.type = "button";
  head.append(headText, closeBtn);
  card.appendChild(head);

  if (isSubgraph && opts.subgraph.description) {
    card.appendChild(el("p", "iw-kg-desc", opts.subgraph.description));
  }
  if (isSubgraph && opts.prereqTitles && opts.prereqTitles.length > 0) {
    const prereqBar = el("div", "iw-kg-prereq-bar");
    prereqBar.appendChild(el("span", "iw-kg-prereq-label", "Builds on:"));
    for (const title of opts.prereqTitles) {
      prereqBar.appendChild(el("span", "iw-kg-prereq-pill", title));
    }
    card.appendChild(prereqBar);
  }

  const body = el("div", "iw-kg-body");

  let titleInput: HTMLInputElement | null = null;
  let subjectInput: HTMLInputElement | null = null;

  if (!isSubgraph) {
    const row = el("div", "iw-kg-grid-2");

    const titleField = el("div", "iw-field");
    titleField.appendChild(el("label", "", "Topic / Graph Title"));
    titleInput = el("input", "iw-input") as HTMLInputElement;
    titleInput.placeholder = "e.g. Organic Chemistry or Neuroscience";
    titleInput.maxLength = 120;
    titleInput.setAttribute("data-kg-title", "true");
    titleInput.onkeydown = (e) => e.stopPropagation();
    titleField.appendChild(titleInput);

    const subjectField = el("div", "iw-field");
    subjectField.appendChild(el("label", "", "Subject Area (optional)"));
    subjectInput = el("input", "iw-input") as HTMLInputElement;
    subjectInput.placeholder = "Defaults to title";
    subjectInput.maxLength = 120;
    subjectInput.onkeydown = (e) => e.stopPropagation();
    subjectField.appendChild(subjectInput);

    row.append(titleField, subjectField);
    body.appendChild(row);
  }

  // Goal
  const goalField = el("div", "iw-field");
  goalField.appendChild(
    el("label", "", isSubgraph ? "Focus or Goal (optional)" : "Learning Goal (optional)"),
  );
  const goalInput = el("textarea", "iw-input iw-kg-textarea") as HTMLTextAreaElement;
  goalInput.rows = 2;
  goalInput.maxLength = 600;
  goalInput.placeholder = isSubgraph
    ? `Optional emphasis for ${opts.subgraph.title}, such as mechanisms, clinical links, or key pathways`
    : "What do you want to master? e.g. Mechanisms, real world intuition, and active recall fluency";
  goalInput.onkeydown = (e) => e.stopPropagation();
  goalField.appendChild(goalInput);
  body.appendChild(goalField);

  // Depth + Web Research row
  let chosenDepth: DepthOption = "undergrad";
  const depthField = el("div", "iw-field");
  depthField.appendChild(el("label", "", "Depth"));
  const depthRow = el("div", "iw-kg-depth-row");
  const depthBtns: HTMLButtonElement[] = [];
  for (const d of DEPTH_META) {
    const btn = el(
      "button",
      `iw-kg-depth-btn${d.id === chosenDepth ? " is-selected" : ""}`,
    ) as HTMLButtonElement;
    btn.type = "button";
    btn.setAttribute("data-kg-depth", d.id);
    btn.append(
      el("span", "iw-kg-depth-label", d.label),
      el("span", "iw-kg-depth-hint", d.hint),
    );
    btn.onclick = () => {
      chosenDepth = d.id;
      for (const b of depthBtns) b.classList.remove("is-selected");
      btn.classList.add("is-selected");
    };
    depthBtns.push(btn);
    depthRow.appendChild(btn);
  }
  depthField.appendChild(depthRow);
  body.appendChild(depthField);

  // Web Research toggle
  const researchLabel = el("label", "iw-kg-toggle");
  const researchCheck = el("input", "iw-kg-checkbox") as HTMLInputElement;
  researchCheck.type = "checkbox";
  researchCheck.checked = true;
  researchCheck.setAttribute("data-kg-web-research", "true");
  const researchTextWrap = el("span", "iw-kg-toggle-text");
  researchTextWrap.append(
    el("strong", "", "Research online (Web Search)"),
    el(
      "span",
      "",
      "Pulls current textbook structure and primary concepts to ground topics and questions.",
    ),
  );
  researchLabel.append(researchCheck, researchTextWrap);
  body.appendChild(researchLabel);

  // Sources Builder
  const sources: CurriculumSource[] = [];
  const sourcesBox = el("div", "iw-kg-sources-box");
  const sourcesHead = el("div", "iw-kg-sources-head");
  sourcesHead.appendChild(el("span", "iw-kg-sources-title", "Reference Sources (optional)"));
  const sourcesCount = el("span", "iw-kg-sources-count", "0 added");
  sourcesHead.appendChild(sourcesCount);
  sourcesBox.appendChild(sourcesHead);

  type SourceTab = "text" | "url" | "file";
  let activeTab: SourceTab = "text";

  const tabBar = el("div", "iw-kg-source-tabs");
  const tabDefs: Array<{ id: SourceTab; label: string }> = [
    { id: "text", label: "Paste Notes" },
    { id: "url", label: "Add URL" },
    { id: "file", label: "Load Local File" },
  ];
  const tabBtns = new Map<SourceTab, HTMLButtonElement>();
  const tabPanels = new Map<SourceTab, HTMLDivElement>();

  const setActiveTab = (tab: SourceTab) => {
    activeTab = tab;
    for (const [k, btn] of tabBtns) {
      btn.classList.toggle("is-active", k === tab);
    }
    for (const [k, panel] of tabPanels) {
      panel.classList.toggle("iw-hidden", k !== tab);
    }
  };

  for (const t of tabDefs) {
    const b = el(
      "button",
      `iw-kg-source-tab${t.id === activeTab ? " is-active" : ""}`,
      t.label,
    ) as HTMLButtonElement;
    b.type = "button";
    b.onclick = () => setActiveTab(t.id);
    tabBtns.set(t.id, b);
    tabBar.appendChild(b);
  }
  sourcesBox.appendChild(tabBar);

  const sourceNotice = el("div", "iw-kg-source-notice iw-hidden");
  const showSourceNotice = (msg: string, isError = false) => {
    sourceNotice.textContent = msg;
    sourceNotice.className = isError
      ? "iw-kg-source-notice is-error"
      : "iw-kg-source-notice";
  };
  const clearSourceNotice = () => {
    sourceNotice.classList.add("iw-hidden");
    sourceNotice.textContent = "";
  };

  const sourcesList = el("div", "iw-kg-sources-list");
  const renderSourcesList = () => {
    sourcesCount.textContent = `${sources.length} added`;
    sourcesList.innerHTML = "";
    sources.forEach((src, idx) => {
      const chip = el("div", "iw-kg-source-chip");
      const kindBadge = el(
        "span",
        "iw-kg-source-kind",
        src.type === "file" ? "FILE" : src.type === "url" ? "URL" : "NOTES",
      );
      const info = el("span", "iw-kg-source-label", src.label);
      const metaStr = src.content
        ? `${src.content.length.toLocaleString()} chars`
        : src.uri ?? "";
      const meta = el("span", "iw-kg-source-meta", metaStr);
      const rmBtn = el("button", "iw-kg-source-rm", "×") as HTMLButtonElement;
      rmBtn.type = "button";
      rmBtn.title = `Remove ${src.label}`;
      rmBtn.onclick = () => {
        sources.splice(idx, 1);
        renderSourcesList();
      };
      chip.append(kindBadge, info, meta, rmBtn);
      sourcesList.appendChild(chip);
    });
  };

  // Tab 1: Paste Notes
  const textPanel = el("div", "iw-kg-source-panel");
  const noteLabelInput = el("input", "iw-input iw-kg-sm-input") as HTMLInputElement;
  noteLabelInput.placeholder = "Note title (e.g. Lecture 3 Notes)";
  noteLabelInput.maxLength = 120;
  noteLabelInput.onkeydown = (e) => e.stopPropagation();

  const noteContentInput = el("textarea", "iw-input iw-kg-textarea") as HTMLTextAreaElement;
  noteContentInput.rows = 3;
  noteContentInput.placeholder = "Paste syllabus, Markdown notes, key terms, or study guide...";
  noteContentInput.onkeydown = (e) => e.stopPropagation();

  const addNoteBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Add Note") as HTMLButtonElement;
  addNoteBtn.type = "button";
  addNoteBtn.onclick = () => {
    clearSourceNotice();
    const content = noteContentInput.value.trim();
    if (!content) {
      showSourceNotice("Paste some text or notes before adding.", true);
      noteContentInput.focus();
      return;
    }
    const label = noteLabelInput.value.trim() || `Study Note ${sources.length + 1}`;
    sources.push({
      type: "text",
      label: label.slice(0, 160),
      content: content.slice(0, 40_000),
      addedAt: Date.now(),
    });
    noteLabelInput.value = "";
    noteContentInput.value = "";
    renderSourcesList();
  };
  textPanel.append(noteLabelInput, noteContentInput, addNoteBtn);
  tabPanels.set("text", textPanel);

  // Tab 2: Add URL
  const urlPanel = el("div", "iw-kg-source-panel iw-hidden");
  const urlInput = el("input", "iw-input iw-kg-sm-input") as HTMLInputElement;
  urlInput.type = "url";
  urlInput.placeholder = "https://example.org/textbook-chapter";
  urlInput.maxLength = 500;
  urlInput.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      addUrlBtn.click();
    }
  };
  const urlLabelInput = el("input", "iw-input iw-kg-sm-input") as HTMLInputElement;
  urlLabelInput.placeholder = "Optional label (e.g. Molecular Biology Chapter 4)";
  urlLabelInput.maxLength = 120;
  urlLabelInput.onkeydown = (e) => e.stopPropagation();

  const addUrlBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Add URL") as HTMLButtonElement;
  addUrlBtn.type = "button";
  addUrlBtn.onclick = () => {
    clearSourceNotice();
    const uri = urlInput.value.trim();
    if (!uri || !/^https?:\/\//i.test(uri)) {
      showSourceNotice("Enter a valid http:// or https:// URL.", true);
      urlInput.focus();
      return;
    }
    const label = urlLabelInput.value.trim() || uri.replace(/^https?:\/\//i, "").slice(0, 80);
    sources.push({
      type: "url",
      label: label.slice(0, 160),
      uri: uri.slice(0, 600),
      addedAt: Date.now(),
    });
    urlInput.value = "";
    urlLabelInput.value = "";
    renderSourcesList();
  };
  urlPanel.append(urlInput, urlLabelInput, addUrlBtn);
  tabPanels.set("url", urlPanel);

  // Tab 3: Load Local File Path (e.g. Obsidian .md or .txt notes)
  const filePanel = el("div", "iw-kg-source-panel iw-hidden");
  const fileRow = el("div", "iw-kg-file-row");
  const filePathInput = el("input", "iw-input iw-kg-sm-input") as HTMLInputElement;
  filePathInput.placeholder = "/path/to/obsidian/notes.md";
  filePathInput.maxLength = 500;
  filePathInput.setAttribute("data-kg-file-path", "true");
  filePathInput.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      loadFileBtn.click();
    }
  };
  const loadFileBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Load File") as HTMLButtonElement;
  loadFileBtn.type = "button";
  loadFileBtn.setAttribute("data-kg-load-file", "true");
  loadFileBtn.onclick = async () => {
    clearSourceNotice();
    const path = filePathInput.value.trim();
    if (!path) {
      showSourceNotice("Enter a local .md or .txt file path first.", true);
      filePathInput.focus();
      return;
    }
    if (!opts.onIngestFile) {
      showSourceNotice("Local file loading is unavailable right now.", true);
      return;
    }
    loadFileBtn.disabled = true;
    loadFileBtn.textContent = "Loading...";
    try {
      const res = await opts.onIngestFile(path);
      sources.push({
        type: "file",
        label: res.label.slice(0, 160),
        uri: path.slice(0, 600),
        content: res.content.slice(0, 40_000),
        addedAt: Date.now(),
      });
      filePathInput.value = "";
      renderSourcesList();
      showSourceNotice(`Loaded ${res.label} (${res.content.length.toLocaleString()} chars).`);
    } catch (err) {
      showSourceNotice(
        err instanceof Error && err.message ? err.message : "Could not read that file path.",
        true,
      );
    } finally {
      loadFileBtn.disabled = false;
      loadFileBtn.textContent = "Load File";
    }
  };
  fileRow.append(filePathInput, loadFileBtn);
  filePanel.append(
    fileRow,
    el(
      "div",
      "iw-kg-file-hint",
      "Supports local Markdown (.md) and plain text (.txt) files such as Obsidian study notes.",
    ),
  );
  tabPanels.set("file", filePanel);

  sourcesBox.append(textPanel, urlPanel, filePanel, sourceNotice, sourcesList);
  body.appendChild(sourcesBox);
  card.appendChild(body);

  // Status / Error banners
  const progressBanner = el("div", "iw-kg-progress iw-hidden");
  progressBanner.setAttribute("data-kg-progress", "true");
  card.appendChild(progressBanner);

  const errorBanner = el("div", "iw-delete-error iw-hidden");
  errorBanner.setAttribute("data-kg-error", "true");
  card.appendChild(errorBanner);

  // Footer actions
  const actions = el("div", "iw-customize-actions iw-kg-actions");
  const cancelBtn = el("button", "iw-btn iw-btn-secondary iw-btn-sm", "Cancel") as HTMLButtonElement;
  cancelBtn.type = "button";
  const submitBtn = el(
    "button",
    "iw-btn iw-btn-emerald iw-btn-sm",
    isSubgraph ? `Generate ${opts.subgraph.title}` : "Generate Knowledge Graph",
  ) as HTMLButtonElement;
  submitBtn.type = "button";
  submitBtn.setAttribute("data-kg-submit", "true");
  actions.append(cancelBtn, submitBtn);
  card.appendChild(actions);

  let busy = false;
  const dispose = () => {
    backdrop.remove();
    opts.onClose?.();
  };
  const tryClose = () => {
    if (busy) return;
    dispose();
  };
  closeBtn.onclick = tryClose;
  cancelBtn.onclick = tryClose;
  backdrop.onclick = (e) => {
    if (e.target === backdrop) tryClose();
  };

  const setBusy = (next: boolean, msg?: string) => {
    busy = next;
    closeBtn.disabled = next;
    cancelBtn.disabled = next;
    submitBtn.disabled = next;
    researchCheck.disabled = next;
    goalInput.disabled = next;
    if (titleInput) titleInput.disabled = next;
    if (subjectInput) subjectInput.disabled = next;
    for (const b of depthBtns) b.disabled = next;
    submitBtn.textContent = next
      ? "Generating..."
      : isSubgraph
        ? `Generate ${opts.subgraph.title}`
        : "Generate Knowledge Graph";
    if (next && msg) {
      progressBanner.textContent = msg;
      progressBanner.classList.remove("iw-hidden");
    } else {
      progressBanner.classList.add("iw-hidden");
    }
  };

  submitBtn.onclick = async () => {
    if (busy) return;
    errorBanner.classList.add("iw-hidden");
    errorBanner.textContent = "";

    if (opts.mode === "create_graph") {
      const title = titleInput?.value.trim() ?? "";
      if (title.length < 2) {
        errorBanner.textContent = "Enter a topic or graph title (at least 2 characters).";
        errorBanner.classList.remove("iw-hidden");
        titleInput?.focus();
        return;
      }
      const subject = subjectInput?.value.trim() || title;
      const req: GenerateGraphRequest = {
        title,
        subject,
        goal: goalInput.value.trim(),
        depth: chosenDepth,
        webResearch: researchCheck.checked,
        targetNodeCount: chosenDepth === "intro" ? 24 : chosenDepth === "advanced" ? 44 : 36,
        sources: [...sources],
      };
      setBusy(
        true,
        researchCheck.checked
          ? `Researching ${title} online and synthesizing topic DAG and active recall cards...`
          : `Building ${title} topic DAG and active recall cards from your sources...`,
      );
      try {
        const res = await opts.onGenerateGraph(req);
        busy = false;
        backdrop.remove();
        opts.onCreated(res.graph);
      } catch (err) {
        setBusy(false);
        errorBanner.textContent =
          err instanceof Error && err.message
            ? err.message
            : "Could not generate the knowledge graph. Check that the tutor server is running.";
        errorBanner.classList.remove("iw-hidden");
      }
      return;
    }

    // Generate Subgraph mode
    const req: GenerateSubgraphRequest = {
      sources: [...sources],
      webResearch: researchCheck.checked,
      depth: chosenDepth,
      targetNodeCount: chosenDepth === "intro" ? 18 : chosenDepth === "advanced" ? 32 : 24,
      ...(goalInput.value.trim() ? { goal: goalInput.value.trim() } : {}),
    };
    setBusy(
      true,
      researchCheck.checked
        ? `Researching ${opts.subgraph.title} and authoring topics and active recall items...`
        : `Building ${opts.subgraph.title} topics and active recall items...`,
    );
    try {
      const res = await opts.onGenerateSubgraph(opts.graphId, opts.subgraph.id, req);
      busy = false;
      backdrop.remove();
      opts.onGenerated(res);
    } catch (err) {
      setBusy(false);
      errorBanner.textContent =
        err instanceof Error && err.message
          ? err.message
          : `Could not generate ${opts.subgraph.title}. Check that the tutor server is running.`;
      errorBanner.classList.remove("iw-hidden");
    }
  };

  backdrop.appendChild(card);
  container.appendChild(backdrop);

  window.setTimeout(() => {
    if (titleInput) titleInput.focus();
    else goalInput.focus();
  }, 20);

  return dispose;
}
