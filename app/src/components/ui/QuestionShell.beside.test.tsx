/**
 * On a laptop screen (wide but short) the verdict sits beside the answer
 * instead of under it, so the answer keeps its height. jsdom has no layout,
 * so these tests check what the layout hangs on: the card is marked
 * (data-verdict-beside), the parts a question sends to sit with the verdict
 * (the sample data, the output comparison, the model answer) are in the
 * verdict's column, and a check that can be tried again keeps its banner
 * under the editor.
 *
 * Run: npm test -- --testPathPattern=QuestionShell.beside --watchAll=false
 */
/* eslint-disable testing-library/no-node-access -- the tests are about where in the card a part is placed */
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { questions } from '../../data/questions';
import { SAMPLE_CHOOSE_JUSTIFY, SAMPLE_EXPLAIN } from '../../dev/sampleQuestions';
import {
  ClozeCodeQuestion as ClozeQ, CodeLanguage, CodingQuestion as CQ, Difficulty, MultipleChoiceQuestion as MCQ, PredictOutputQuestion as POQ, QuestionType, Topic,
} from '../../types';
import { ChooseJustifyQuestion } from '../ChooseJustifyQuestion';
import { ClozeCodeQuestion } from '../ClozeCodeQuestion';
import { CodingQuestion } from '../CodingQuestion';
import { sampleDataWidth } from '../DataTables';
import { ExplainQuestion } from '../ExplainQuestion';
import { MultipleChoiceQuestion } from '../MultipleChoiceQuestion';
import { PredictOutputQuestion } from '../PredictOutputQuestion';
import { QuestionNavContext, VERDICT_BESIDE_QUERY } from './QuestionShell';

const mockCommands = new Map<number, () => void>();
const MOCK_SHIFT = 1024;
const MOCK_ENTER = 3;

jest.mock('@monaco-editor/react', () => {
  const ReactActual = jest.requireActual('react');
  const MockEditor = ({ value, onChange, onMount }: {
    value: string;
    onChange: (v: string) => void;
    onMount: (editor: any, monaco: any) => void;
  }) => {
    ReactActual.useEffect(() => {
      onMount(
        { addCommand: (k: number, h: () => void) => mockCommands.set(k, h), onKeyDown: () => {}, focus: () => {}, dispose: () => {} },
        { KeyMod: { CtrlCmd: 2048, Shift: MOCK_SHIFT }, KeyCode: { Enter: MOCK_ENTER, Escape: 9 }, editor: { defineTheme: () => {}, setTheme: () => {} } },
      );
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <textarea aria-label="Code editor" value={value} onChange={e => onChange(e.target.value)} />;
  };
  return { __esModule: true, default: MockEditor };
});

/** The screen is a short wide laptop (the query matches) or anything else. */
function screenIs(laptop: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: laptop && query === VERDICT_BESIDE_QUERY,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
}

const withNav = (ui: React.ReactElement) =>
  render(<QuestionNavContext.Provider value={{ label: 'Next question', onNext: jest.fn() }}>{ui}</QuestionNavContext.Provider>);

const card = () => screen.getByRole('article');
const slot = () => card().querySelector('[data-verdict-slot]') as HTMLElement;
const answerArea = () => card().querySelector('[data-answer-area]') as HTMLElement;

const mcq = questions.find(x => x.id === 'pe1-m2-8') as unknown as MCQ;

function answerMcq() {
  const group = screen.getByRole('radiogroup', { name: 'Answer options' });
  fireEvent.click(within(group).getAllByRole('radio')[0]);
  fireEvent.click(screen.getByRole('button', { name: /Check answer/ }));
}

const SQL: CQ = {
  id: 'beside_sql_1',
  type: QuestionType.CODING,
  difficulty: Difficulty.BEGINNER,
  topic: Topic.PY_BASICS,
  question: 'Return every product name.',
  explanation: 'SELECT names the column, FROM the table.',
  language: CodeLanguage.SQL,
  starterCode: '-- your query',
  testCases: [{ input: '', expectedOutput: 'names', description: 'selects the names' }],
  solution: 'SELECT ProductName\nFROM Products;\n-- OR\nSELECT p.ProductName\nFROM Products AS p;',
  tieredHints: { apiSignature: 'SELECT cols FROM tbl;', skeleton: 'SELECT ____\nFROM ____;' },
  tables: [{ name: 'Products', columns: ['ProductName', 'Price'], rows: [['Kite', 12], ['Lamp', 64], ['Atlas', 129]] }],
} as CQ;

const PREDICT: POQ = {
  id: 'beside_predict_1',
  type: QuestionType.PREDICT_OUTPUT,
  difficulty: Difficulty.BEGINNER,
  topic: Topic.PY_BASICS,
  question: 'What does this print?',
  explanation: 'range(3) counts 0, 1, 2.',
  language: CodeLanguage.PYTHON,
  code: 'for n in range(3):\n    print(n)',
  expectedOutput: '0\n1\n2',
} as POQ;

function answerPredictWrong() {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '1\n2\n3' } });
  fireEvent.click(screen.getByRole('button', { name: /Check answer/ }));
}

async function check() {
  await act(async () => { mockCommands.get(MOCK_SHIFT | MOCK_ENTER)!(); });
}

describe('the verdict beside the answer', () => {
  afterEach(() => {
    mockCommands.clear();
    screenIs(false);
  });

  it('marks the card once there is a verdict, on a short wide screen only', () => {
    screenIs(true);
    withNav(<MultipleChoiceQuestion question={mcq} onAnswer={jest.fn()} showHints />);
    expect(card()).not.toHaveAttribute('data-verdict-beside');
    answerMcq();
    expect(card()).toHaveAttribute('data-verdict-beside');
    // The verdict is still one live region, outside the answer area.
    expect(answerArea()).not.toContainElement(screen.getByRole('status'));
  });

  it('leaves the verdict under the answer on any other screen', () => {
    screenIs(false);
    withNav(<MultipleChoiceQuestion question={mcq} onAnswer={jest.fn()} showHints />);
    answerMcq();
    expect(screen.getByRole('status')).toHaveTextContent(/Correct|Not quite/);
    expect(card()).not.toHaveAttribute('data-verdict-beside');
  });

  it('keeps a failed check that can be tried again under the editor, with the sample data beside the editor', async () => {
    screenIs(true);
    withNav(<CodingQuestion question={SQL} onAnswer={jest.fn()} showHints />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Code editor' }), { target: { value: 'SELECT 1' } });
    await check();
    expect(screen.getByRole('status')).toHaveTextContent('Not yet');
    expect(card()).not.toHaveAttribute('data-verdict-beside');
    expect(answerArea()).toContainElement(screen.getByLabelText('Sample data'));
  });

  it('once the answer is settled, puts the sample data with the verdict and the solution under the code', async () => {
    screenIs(true);
    withNav(<CodingQuestion question={SQL} onAnswer={jest.fn()} showHints />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Code editor' }), { target: { value: 'SELECT p.ProductName' } });
    await check();
    fireEvent.click(screen.getByRole('button', { name: /Give up/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    expect(card()).toHaveAttribute('data-verdict-beside');
    expect(slot()).toContainElement(screen.getByLabelText('Sample data'));
    expect(answerArea()).not.toContainElement(screen.getByLabelText('Sample data'));
    expect(answerArea()).toContainElement(screen.getByRole('region', { name: 'Solution' }));
  });

  it('shows beside the code the accepted form closest to the learner\'s, and says how many there are', async () => {
    screenIs(false);
    withNav(<CodingQuestion question={SQL} onAnswer={jest.fn()} showHints />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Code editor' }), { target: { value: 'SELECT p.ProductName' } });
    await check();
    fireEvent.click(screen.getByRole('button', { name: /Give up/ }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    const solution = screen.getByRole('region', { name: 'Solution' });
    expect(solution).toHaveTextContent('the closest of 2 accepted forms');
    expect(solution).toHaveTextContent('FROM Products AS p;');
    expect(solution).not.toHaveTextContent('-- OR');
    // On this screen the sample data stays beside the editor.
    expect(answerArea()).toContainElement(screen.getByLabelText('Sample data'));
  });

  it('puts what was typed against what was expected with the verdict', () => {
    screenIs(true);
    withNav(<PredictOutputQuestion question={PREDICT} onAnswer={jest.fn()} showHints />);
    answerPredictWrong();
    expect(card()).toHaveAttribute('data-verdict-beside', 'true');
    expect(slot()).toContainElement(screen.getByText('Expected output'));
    expect(slot()).toContainElement(screen.getByText('Your output'));
  });

  it('leaves that comparison under the code on any other screen', () => {
    screenIs(false);
    withNav(<PredictOutputQuestion question={PREDICT} onAnswer={jest.fn()} showHints />);
    answerPredictWrong();
    expect(answerArea()).toContainElement(screen.getByText('Expected output'));
  });

  it('moves the sample data of a fill in the blanks to the verdict once checked, so the tables keep their rows', () => {
    screenIs(true);
    const cloze = questions.find(x => x.id === 'tsql-joins-cloze-1') as unknown as ClozeQ;
    expect(cloze.tables?.length).toBeGreaterThan(1);
    withNav(<ClozeCodeQuestion question={cloze} onAnswer={jest.fn()} showHints />);
    // While answering the tables sit above the code they are read against.
    expect(answerArea()).toContainElement(screen.getByLabelText('Sample data'));
    screen.getAllByRole('textbox').forEach(box => fireEvent.change(box, { target: { value: 'x' } }));
    fireEvent.click(screen.getByRole('button', { name: /Check answer/ }));
    // The verdict's column is as wide as the grids need, side by side.
    expect(card()).toHaveAttribute('data-verdict-beside', 'data');
    expect(Number(card().style.getPropertyValue('--verdict-data-ch'))).toBeGreaterThanOrEqual(sampleDataWidth(cloze.tables));
    expect(slot()).toContainElement(screen.getByLabelText('Sample data'));
    expect(answerArea()).not.toContainElement(screen.getByLabelText('Sample data'));
    expect(answerArea()).toContainElement(screen.getByLabelText('Code with blanks'));
  });

  it('keeps the usual split for a fill in the blanks with no sample data', () => {
    screenIs(true);
    const cloze = questions.find(x => x.type === 'cloze_code' && !(x as unknown as ClozeQ).tables?.length) as unknown as ClozeQ;
    withNav(<ClozeCodeQuestion question={cloze} onAnswer={jest.fn()} showHints />);
    screen.getAllByRole('textbox').forEach(box => fireEvent.change(box, { target: { value: 'x' } }));
    fireEvent.click(screen.getByRole('button', { name: /Check answer/ }));
    expect(card()).toHaveAttribute('data-verdict-beside', 'true');
    expect(card().style.getPropertyValue('--verdict-data-ch')).toBe('');
  });

  it('gives the two columns of a choose and justify more of the width', () => {
    screenIs(true);
    withNav(<ChooseJustifyQuestion question={SAMPLE_CHOOSE_JUSTIFY} onAnswer={jest.fn()} showHints />);
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Your decision' })).getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Lock in decision' }));
    expect(card()).not.toHaveAttribute('data-verdict-beside');
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'The reason it is right' })).getAllByRole('radio')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(card()).toHaveAttribute('data-verdict-beside', 'wide');
  });

  it('moves the model answer of an explain to the verdict once the key points are recorded', () => {
    screenIs(true);
    withNav(<ExplainQuestion question={SAMPLE_EXPLAIN} onAnswer={jest.fn()} showHints />);
    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: 'At-least-once never loses a batch.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit and see the key points' }));
    // While ticking there is no verdict: the model answer is beside the learner's.
    expect(answerArea()).toContainElement(screen.getByText('Model answer'));
    fireEvent.click(screen.getByRole('button', { name: /^Record 0 of/ }));
    expect(card()).toHaveAttribute('data-verdict-beside');
    expect(slot()).toContainElement(screen.getByText('Model answer'));
  });
});
