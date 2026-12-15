/**
 * The code editor shows suggestions but never changes what is typed: the
 * question hands Monaco every setting in EDITOR_AS_TYPED (utils/asTyped), so
 * Enter is a new line, nothing auto-closes, and a suggestion is taken only
 * when the learner picks it.
 *
 * Monaco is mocked as a textarea that records the options it was given.
 *
 * Run: npm test -- --testPathPattern=CodingQuestion.typing --watchAll=false
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { CodingQuestion } from './CodingQuestion';
import { EDITOR_AS_TYPED } from '../utils/asTyped';
import { CodeLanguage, CodingQuestion as CQ, Difficulty, QuestionType, Topic } from '../types';

let mockOptions: Record<string, unknown> | undefined;

jest.mock('@monaco-editor/react', () => {
  const MockEditor = ({ value, options }: { value: string; options: Record<string, unknown> }) => {
    mockOptions = options;
    return <textarea aria-label="Code editor" value={value} readOnly />;
  };
  return { __esModule: true, default: MockEditor };
});

const QUESTION: CQ = {
  id: 'typing_coding_1',
  type: QuestionType.CODING,
  difficulty: Difficulty.BEGINNER,
  topic: Topic.PY_BASICS,
  question: 'Sum the numbers list and print the total.',
  explanation: 'sum() adds the iterable.',
  language: CodeLanguage.PYTHON,
  starterCode: '# your code here',
  testCases: [{ input: '', expectedOutput: '15', description: 'sums the list' }],
  solution: 'total = sum(numbers)\nprint(total)',
} as CQ;

/** The options the question hands Monaco. */
const editorOptions = () => {
  mockOptions = undefined;
  render(<CodingQuestion question={QUESTION} onAnswer={jest.fn()} showHints />);
  expect(screen.getByRole('textbox', { name: 'Code editor' })).toBeInTheDocument();
  return mockOptions;
};

describe('the code editor of a coding question', () => {
  it('is given every keep-what-is-typed setting', () => {
    expect(editorOptions()).toMatchObject(EDITOR_AS_TYPED);
  });

  it('keeps suggestions on, with none taken by Enter, a typed character or Tab alone', () => {
    expect(editorOptions()).toMatchObject({
      quickSuggestions: true,
      suggestOnTriggerCharacters: true,
      suggest: { selectionMode: 'never' },
      acceptSuggestionOnEnter: 'off',
      acceptSuggestionOnCommitCharacter: false,
      tabCompletion: 'off',
    });
  });

  it('does not auto-close, auto-surround or format', () => {
    expect(editorOptions()).toMatchObject({
      autoClosingBrackets: 'never',
      autoClosingQuotes: 'never',
      autoSurround: 'never',
      formatOnType: false,
      formatOnPaste: false,
    });
  });
});
