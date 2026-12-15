/**
 * An answer stays as it was typed: suggestions may show, but nothing rewrites
 * the text unless the learner picks a suggestion. These are the settings that
 * guarantee it, for the code editor and for the plain text fields.
 *
 * Run: npm test -- --testPathPattern=asTyped --watchAll=false
 */
import { EDITOR_AS_TYPED, FIELD_AS_TYPED } from './asTyped';

describe('the code editor keeps what is typed', () => {
  it('still shows suggestions while typing', () => {
    expect(EDITOR_AS_TYPED.quickSuggestions).toBe(true);
    expect(EDITOR_AS_TYPED.suggestOnTriggerCharacters).toBe(true);
    expect(EDITOR_AS_TYPED.wordBasedSuggestions).toBe('matchingDocuments');
  });

  it('takes a suggestion only when the learner goes to one: none is highlighted when the list opens', () => {
    expect(EDITOR_AS_TYPED.suggest?.selectionMode).toBe('never');
  });

  it('Enter is a new line, and neither a typed character nor Tab takes a suggestion', () => {
    expect(EDITOR_AS_TYPED.acceptSuggestionOnEnter).toBe('off');
    expect(EDITOR_AS_TYPED.acceptSuggestionOnCommitCharacter).toBe(false);
    expect(EDITOR_AS_TYPED.tabCompletion).toBe('off');
    expect(EDITOR_AS_TYPED.inlineSuggest?.enabled).toBe(false);
  });

  it('never closes, types over, wraps or deletes a bracket, quote or comment on its own', () => {
    expect(EDITOR_AS_TYPED.autoClosingBrackets).toBe('never');
    expect(EDITOR_AS_TYPED.autoClosingQuotes).toBe('never');
    expect(EDITOR_AS_TYPED.autoClosingComments).toBe('never');
    expect(EDITOR_AS_TYPED.autoClosingOvertype).toBe('never');
    expect(EDITOR_AS_TYPED.autoClosingDelete).toBe('never');
    expect(EDITOR_AS_TYPED.autoSurround).toBe('never');
  });

  it('never reformats or re-indents what was typed or pasted', () => {
    expect(EDITOR_AS_TYPED.formatOnType).toBe(false);
    expect(EDITOR_AS_TYPED.formatOnPaste).toBe(false);
    expect(EDITOR_AS_TYPED.autoIndentOnPaste).toBe(false);
    expect(EDITOR_AS_TYPED.linkedEditing).toBe(false);
    // 'full' re-indents a line while it is typed; 'advanced' only carries the indentation to the next line on Enter.
    expect(EDITOR_AS_TYPED.autoIndent).toBe('advanced');
  });
});

describe('a text field keeps what is typed', () => {
  it('turns off the browser\'s spelling, autocorrect, autocapitalise and autocomplete', () => {
    expect(FIELD_AS_TYPED).toEqual({ spellCheck: false, autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off' });
  });
});
