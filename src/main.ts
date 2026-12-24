import { around } from "monkey-around";
import { registerFileView } from "obsidian-file-view/pane";
import { FileView, Notice, Plugin, WorkspaceLeaf, loadPrism, type Events, type ViewState } from "obsidian";
import { registerKnap as registerCodeMirrorMode } from "knap/codemirror";
import { registerKnap as registerPrismGrammar } from "knap/prism";
import { VAULTQUERY_API_READY_EVENT } from "vaultquery/api";
import { TemplateBlock } from "./block";
import { noteBlocks } from "./note-blocks";
import { QueryBlock } from "./query-block";
import { parseSettings, type QuerySettings } from "./settings";
import { MARKDOWN_TEMPLATE_PATH, TEMPLATE_PATH, TEMPLATE_VIEW } from "./shared";
import { TemplateView } from "./template-view";
import "obsidian-file-view/styles.css";
import "./styles.css";

function isModeRegistry(value: unknown): value is Parameters<typeof registerCodeMirrorMode>[0] {
  return (typeof value === "function" || (typeof value === "object" && value !== null))
    && "defineMode" in value && typeof value.defineMode === "function"
    && "defineMIME" in value && typeof value.defineMIME === "function"
    && (!("modeInfo" in value) || value.modeInfo === undefined || Array.isArray(value.modeInfo));
}

function queryOf(source: string): QuerySettings | null {
  try {
    const settings = parseSettings(source);

    return settings.query ? { ...settings, query: settings.query } : null;
  } catch {
    return null;
  }
}

export default class KnapsackPlugin extends Plugin {
  onload(): void {
    registerFileView(this, TEMPLATE_VIEW, ["knap"], (leaf, accepts) => new TemplateView(leaf, accepts), () => {
      new Notice("Knapsack could not register .knap files.");
    });
    this.routeMarkdownTemplates();
    const extensions = [noteBlocks(this.app)];
    this.registerEditorExtension(extensions);
    const workspace: Events = this.app.workspace;
    this.registerEvent(workspace.on(VAULTQUERY_API_READY_EVENT, () => {
      extensions[0] = noteBlocks(this.app);
      this.app.workspace.updateOptions();
    }));
    this.registerMarkdownCodeBlockProcessor("knapsack", (source, el, ctx) => {
      const query = queryOf(source);

      ctx.addChild(query ? new QueryBlock(this.app, query, el, ctx.sourcePath) : new TemplateBlock(this.app, source, el, ctx.sourcePath));
    });

    void loadPrism().then((prism: { languages: Record<string, unknown> }) => {
      registerPrismGrammar(prism);
      this.register(() => delete prism.languages.knap);
    });
    const codeMirror = "CodeMirror" in window ? window.CodeMirror : undefined;

    if (isModeRegistry(codeMirror)) registerCodeMirrorMode(codeMirror);
  }

  private routeMarkdownTemplates(): void {
    const show = (type: string, from: string): void => {
      for (const leaf of this.app.workspace.getLeavesOfType(from)) {
        const file = leaf.view instanceof FileView ? leaf.view.file : null;

        if (file && MARKDOWN_TEMPLATE_PATH.test(file.path)) void leaf.setViewState({ ...leaf.getViewState(), type });
      }
    };

    const viewFor = (type: string, file: unknown): string => {
      if (typeof file !== "string") return type;
      if (type === "markdown" && MARKDOWN_TEMPLATE_PATH.test(file)) return TEMPLATE_VIEW;

      return type === TEMPLATE_VIEW && !TEMPLATE_PATH.test(file) ? "markdown" : type;
    };

    this.register(() => show("markdown", TEMPLATE_VIEW));
    this.register(around(WorkspaceLeaf.prototype, {
      setViewState(next) {
        return function (this: WorkspaceLeaf, state: ViewState, ...rest) {
          const type = viewFor(state.type, state.state?.file);

          return next.call(this, type === state.type ? state : { ...state, type }, ...rest);
        };
      },
    }));
    this.app.workspace.onLayoutReady(() => show(TEMPLATE_VIEW, "markdown"));
  }
}
