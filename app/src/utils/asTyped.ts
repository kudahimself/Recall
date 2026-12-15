import type { editor } from 'monaco-editor';

/**
 * An answer stays as it was typed. Suggestions may show, but nothing rewrites
 * the text: one is taken only when the learner picks it (a click, or an arrow
 * key onto it and then Tab). These are the settings for both kinds of answer
 * box, so the code editor and the plain text fields cannot drift apart.
 */

/** A text field or textarea: the browser neither corrects, capitalises nor fills in what is typed. */
export const FIELD_AS_TYPED = {
  spellCheck: false,
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
} as const;

/** The code editor (Monaco). */
export const EDITOR_AS_TYPED: editor.IStandaloneEditorConstructionOptions = {
  // Suggestions open while typing, as a list to read or pick from.
  quickSuggestions: true,
  suggestOnTriggerCharacters: true,
  wordBasedSuggestions: 'matchingDocuments',
  // None is highlighted until an arrow key moves onto one, so Tab still indents
  // and only a suggestion the learner went to can be taken.
  suggest: { selectionMode: 'never' },
  // Enter is a new line, and typing "." or "(" never takes a suggestion.
  acceptSuggestionOnEnter: 'off',
  acceptSuggestionOnCommitCharacter: false,
  // Tab does not complete the word under the cursor on its own.
  tabCompletion: 'off',
  inlineSuggest: { enabled: false },
  // A bracket or quote is the one character typed: no closing twin, no typing
  // over one, no wrapping of a selection, no deleting the pair together.
  autoClosingBrackets: 'never',
  autoClosingQuotes: 'never',
  autoClosingComments: 'never',
  autoClosingOvertype: 'never',
  autoClosingDelete: 'never',
  autoSurround: 'never',
  // Enter keeps the indentation going; a line already typed is never re-indented or reformatted.
  autoIndent: 'advanced',
  autoIndentOnPaste: false,
  formatOnType: false,
  formatOnPaste: false,
  linkedEditing: false,
};
