import { autocompletion, completionKeymap, type CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import { indentWithTab } from "@codemirror/commands";
import { StreamLanguage, syntaxTree } from "@codemirror/language";
import { Prec, type Extension, type Range } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, keymap, showPanel, tooltips } from "@codemirror/view";
import type { WorkspaceLeaf } from "obsidian";
import { SourceEditorView } from "obsidian-file-view";
import { EditorPane, type AcceptsExtension } from "obsidian-file-view/pane";
import { knapStreamParser } from "knap/codemirror";
import { TEMPLATE_VIEW, tokenMark } from "./shared";

type EditorTools = typeof import("./editor");

let tools: EditorTools | undefined;
let loading: Promise<void> | undefined;

function loadTools(): Promise<void> {
  return loading ??= import("./editor").then(loaded => { tools = loaded; });
}

const knapLanguage = StreamLanguage.define(knapStreamParser);

function visibleTokens(view: EditorView) {
  const tree = syntaxTree(view.state);
  const marks: Range<Decoration>[] = [];

  for (const { from, to } of view.visibleRanges) {
    tree.iterate({ from, to, enter(node) {
      if (!node.type.isTop && node.to > from && node.from < to) {
        marks.push(tokenMark(node.name).range(Math.max(from, node.from), Math.min(to, node.to)));
      }
    } });
  }

  return Decoration.set(marks);
}

const highlighting = ViewPlugin.define(view => ({
  decorations: visibleTokens(view),
  update(update) {
    if (update.viewportChanged || syntaxTree(update.state) !== syntaxTree(update.startState)) {
      this.decorations = visibleTokens(update.view);
    }
  },
}), { decorations: plugin => plugin.decorations });

const pairing = EditorView.inputHandler.of((view, from, to, text, insert) => {
  if (!tools || view.composing || view.state.selection.ranges.length !== 1 || !insert().isUserEvent("input.type")) return false;
  const paired = tools.pairTemplateInput(view.state.doc.toString(), from, to, text);

  if (!paired) return false;
  view.dispatch({
    changes: { from: paired.from, to: paired.to, insert: paired.insert },
    selection: { anchor: paired.anchor },
    userEvent: paired.insert ? "input.type" : "select",
    scrollIntoView: true,
  });

  return true;
});

const emptyPairBackspace = Prec.highest(keymap.of([{
  key: "Backspace",
  run(view) {
    if (!tools || !view.state.selection.main.empty || view.state.selection.ranges.length !== 1) return false;
    const pair = tools.emptyTemplatePair(view.state.doc.toString(), view.state.selection.main.head);

    if (!pair) return false;
    view.dispatch({ changes: pair, selection: { anchor: pair.from }, userEvent: "delete.backward" });

    return true;
  },
}]));

const validationPanel = showPanel.of(view => {
  const dom = createDiv({ cls: "knapsack-validation" });
  let checked: unknown;
  const refresh = (current: EditorView): void => {
    const doc = tools ? current.state.doc : null;

    if (doc === checked) return;
    checked = doc;
    const errors = doc && tools ? tools.validate(doc.toString()) : "";

    dom.setText(errors);
    dom.toggle(errors !== "");
  };

  refresh(view);

  return { dom, update: update => refresh(update.view) };
});

function completions(context: CompletionContext): CompletionResult | null {
  return tools?.complete(context.state.doc.toString(), context.pos) ?? null;
}

export class TemplateView extends SourceEditorView {
  protected readonly pane = new EditorPane(this, "knapsack-editor");

  constructor(leaf: WorkspaceLeaf, private readonly accepts: AcceptsExtension) {
    super(leaf);
  }

  getViewType(): string {
    return TEMPLATE_VIEW;
  }

  canAcceptExtension(extension: string): boolean {
    return extension.toLowerCase() === "md" || this.accepts(extension);
  }

  protected onOpen(): Promise<void> {
    void loadTools().then(() => this.editor?.dispatch({}));

    return Promise.resolve();
  }

  protected override editorExtensions(): Extension {
    return [
      EditorView.lineWrapping,
      knapLanguage,
      highlighting,
      pairing,
      emptyPairBackspace,
      validationPanel,
      tooltips({ tooltipSpace: view => view.scrollDOM.getBoundingClientRect() }),
      autocompletion({ override: [completions] }),
      keymap.of([...completionKeymap, indentWithTab]),
    ];
  }
}
