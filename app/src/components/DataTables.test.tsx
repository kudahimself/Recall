import React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import { DataTables, sampleDataWidth } from './DataTables';
import { InlineText } from './ui/InlineText';
import { PredictOutputQuestion } from './PredictOutputQuestion';
import { MultipleChoiceQuestion } from './MultipleChoiceQuestion';
import { ClozeCodeQuestion } from './ClozeCodeQuestion';
import { questions } from '../data/questions';
import { getCourseForTopic } from '../utils/courseConfig';
import {
  Course,
  Difficulty,
  QuestionType,
  Topic,
  ClozeCodeQuestion as ClozeQ,
  MultipleChoiceQuestion as MCQ,
  PredictOutputQuestion as PredictQ,
} from '../types';

const byId = <T,>(id: string) => questions.find(q => q.id === id) as unknown as T;

const table = (name: string) => {
  const match = screen.getAllByRole('figure').find(f => within(f).queryByText(name));
  if (!match) throw new Error(`no table named ${name}`);
  return match;
};
const codesIn = (el: HTMLElement) => within(el).queryAllByText((_, node) => node?.tagName === 'CODE');
const questionHeading = () => screen.getByRole('heading', { level: 2 });

describe('DataTables', () => {
  it('renders nothing when a question has no tables', () => {
    const { container } = render(<DataTables />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders each table with its name, column headers and rows', () => {
    render(
      <DataTables
        tables={[
          { name: 'dbo.Payment', columns: ['PaymentId', 'Amount'], rows: [[1, 10], [2, 20]] },
          { name: 'dbo.Visit', columns: ['Region'], rows: [['North']] },
        ]}
      />,
    );
    const payment = table('dbo.Payment');
    const headers = within(payment).getAllByRole('columnheader').map(h => h.textContent);
    expect(headers).toEqual(['PaymentId', 'Amount']);
    const cells = within(payment).getAllByRole('cell').map(c => c.textContent);
    expect(cells).toEqual(['1', '10', '2', '20']);
    expect(screen.getByText('dbo.Visit')).toBeInTheDocument();
  });

  it('lets a long column name break at its camel-case humps and underscores, keeping its text', () => {
    render(<DataTables tables={[{ name: 'dbo.D', columns: ['EffectiveDate', 'order_date', 'Id'], rows: [] }]} />);
    const [effective, orderDate, id] = screen.getAllByRole('columnheader');
    const pieces = (h: HTMLElement) => Array.from(h.childNodes).map(n => (n.nodeName === 'WBR' ? '|' : n.textContent)).join('');
    expect([effective, orderDate, id].map(h => h.textContent)).toEqual(['EffectiveDate', 'order_date', 'Id']);
    expect([effective, orderDate, id].map(pieces)).toEqual(['Effective|Date', 'order_|date', 'Id']);
  });

  it('pads a numeric column to its widest decimal places', () => {
    render(<DataTables tables={[{ name: 'dbo.P', columns: ['Id', 'Price'], rows: [[1, 129], [2, 24.99]] }]} />);
    expect(screen.getAllByRole('cell').map(c => c.textContent)).toEqual(['1', '129.00', '2', '24.99']);
  });

  it('shows NULL distinctly from the text "NULL" and marks an empty table', () => {
    render(
      <DataTables
        tables={[
          { name: 'dbo.T', columns: ['A', 'B'], rows: [[null, 'NULL']] },
          { name: 'dbo.Empty', columns: ['A'], rows: [] },
        ]}
      />,
    );
    const [realNull, textNull] = within(table('dbo.T')).getAllByRole('cell');
    expect(realNull).toHaveClass('null');
    expect(textNull).not.toHaveClass('null');
    expect(within(table('dbo.Empty')).getByText('(no rows)')).toBeInTheDocument();
  });

  it('lets a value of several words wrap, and keeps a one-word value (a date, a code, an email) whole', () => {
    render(<DataTables tables={[{ name: 'dbo.C', columns: ['FullName', 'SignupDate', 'Code', 'Email'], rows: [['Ingrid Berg', '2024-03-14', 'C-001', 'ingrid@example.no']] }]} />);
    const [fullName, ...oneWord] = screen.getAllByRole('cell');
    expect(fullName).toHaveClass('words');
    oneWord.forEach(cell => expect(cell).not.toHaveClass('words'));
  });

  describe('grids too wide to sit side by side', () => {
    // jsdom has no layout: a stand-in ResizeObserver, and widths set by hand.
    // Every observer the grids set up is told.
    const observers = new Set<() => void>();
    const notify = () => observers.forEach(cb => cb());
    const RealResizeObserver = (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    beforeEach(() => {
      (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
        private cb: () => void;
        constructor(cb: () => void) { this.cb = cb; observers.add(cb); }
        observe() {}
        disconnect() { observers.delete(this.cb); }
      };
    });
    afterEach(() => {
      (globalThis as { ResizeObserver?: unknown }).ResizeObserver = RealResizeObserver;
      observers.clear();
    });
    const width = (el: Element, w: number, prop: 'offsetWidth' | 'clientWidth') =>
      Object.defineProperty(el, prop, { configurable: true, value: w });
    /** Give the box's parent this much room and each grid this width, then let the observers measure. */
    const layOut = (room: number, grids: number[]) => {
      const box = screen.getByLabelText('Sample data');
      // eslint-disable-next-line testing-library/no-node-access -- the room is the parent's, which has no role of its own
      width(box.parentElement!, room, 'clientWidth');
      screen.getAllByRole('figure').forEach((g, i) => width(g, grids[i], 'offsetWidth'));
      act(() => notify());
      return box;
    };
    /** The line (0, 1, ...) each grid ended up on, by its place in the box. */
    const linesOf = (box: HTMLElement) =>
      // eslint-disable-next-line testing-library/no-node-access -- which line a grid sits on is its parent in the box
      screen.getAllByRole('figure').map(g => Array.from(box.children).indexOf(g.parentElement!));
    const grid = (name: string) => ({ name, columns: ['A'], rows: [[1], [2], [3]] });
    const two = [grid('dbo.DimCustomer'), grid('dbo.FactOrders')];

    it('stand one under the other (each giving up rows) instead of wrapping onto a line that spills over the code', () => {
      render(<DataTables tables={two} />);
      const box = layOut(664, [641, 500]);
      expect(box).toHaveClass('stacked');
      expect(linesOf(box)).toEqual([0, 1]);
    });

    it('sit side by side again once the room is there', () => {
      render(<DataTables tables={two} />);
      layOut(664, [641, 500]);
      const box = layOut(1600, [790, 540]);
      expect(box).not.toHaveClass('stacked');
      expect(linesOf(box)).toEqual([0, 0]);
    });

    it('a single grid never stacks', () => {
      render(<DataTables tables={[two[0]]} />);
      expect(layOut(400, [641])).not.toHaveClass('stacked');
    });

    it('takes the room of the nearest ancestor with a box, when what holds the grids leaves none', () => {
      // Beside the verdict of a fill in the blanks the grids' holder is display: contents, as wide as nothing.
      render(
        <div data-testid="column">
          <div style={{ display: 'contents' }}>
            <DataTables tables={two} />
          </div>
        </div>,
      );
      width(screen.getByTestId('column'), 600, 'clientWidth');
      screen.getAllByRole('figure').forEach((g, i) => width(g, [280, 290][i], 'offsetWidth'));
      act(() => notify());
      expect(linesOf(screen.getByLabelText('Sample data'))).toEqual([0, 0]);
      width(screen.getByTestId('column'), 500, 'clientWidth');
      act(() => notify());
      expect(linesOf(screen.getByLabelText('Sample data'))).toEqual([0, 1]);
    });

    const three = [grid('dbo.DimProduct'), grid('stg.Product'), grid('dbo.EtlRunLog')];

    it('two narrow grids share a line and the wide one takes the next', () => {
      render(<DataTables tables={three} />);
      const box = layOut(700, [250, 330, 480]);
      expect(linesOf(box)).toEqual([0, 0, 1]);
      expect(box).toHaveClass('stacked');
    });

    it('sharing their row with a job they take a line each, leaving the rest of the row to it', () => {
      render(
        <div style={{ display: 'flex' }}>
          <DataTables tables={three} />
          <div>the job</div>
        </div>,
      );
      expect(linesOf(layOut(700, [250, 330, 480]))).toEqual([0, 1, 2]);
    });
  });

  describe('sampleDataWidth, about how wide the grids are side by side', () => {
    it('counts each column at its longest text, as the grid prints it', () => {
      // Id: "Id" and "1" -> 2; Price: "129.00" -> 6; each plus a cell's padding (2).
      expect(sampleDataWidth([{ name: 'P', columns: ['Id', 'Price'], rows: [[1, 129], [2, 24.99]] }])).toBe(2 + 2 + 6 + 2);
    });

    it('adds the grids up, with a gap between them, and is nothing without data', () => {
      const one = sampleDataWidth([{ name: 'A', columns: ['Name'], rows: [['Ingrid Berg']] }]);
      const other = sampleDataWidth([{ name: 'B', columns: ['City'], rows: [[null]] }]);
      expect(sampleDataWidth([
        { name: 'A', columns: ['Name'], rows: [['Ingrid Berg']] },
        { name: 'B', columns: ['City'], rows: [[null]] },
      ])).toBe(one + other + 2);
      expect(sampleDataWidth(undefined)).toBe(0);
      expect(sampleDataWidth([])).toBe(0);
    });
  });
});

describe('InlineText, the one prose renderer in every course', () => {
  it('turns backticked spans into inline code and leaves the rest as text', () => {
    render(<p data-testid="text"><InlineText text="Use `IS NULL`, not `= NULL`." /></p>);
    const text = screen.getByTestId('text');
    expect(codesIn(text).map(c => c.textContent)).toEqual(['IS NULL', '= NULL']);
    expect(text.textContent).toBe('Use IS NULL, not = NULL.');
  });

  it('shows an unpaired backtick as written', () => {
    render(<p data-testid="text"><InlineText text="a `b` c ` d" /></p>);
    const text = screen.getByTestId('text');
    expect(codesIn(text)).toHaveLength(1);
    expect(text.textContent).toBe('a b c ` d');
  });

  it('keeps a fenced JS snippet, template literal and all, as one block of code', () => {
    const q = byId<MCQ>('js-misc-mcq-4');
    render(<MultipleChoiceQuestion question={q} onAnswer={() => {}} showHints={false} />);
    const heading = questionHeading();
    const codes = codesIn(heading);
    expect(codes).toHaveLength(1);
    // eslint-disable-next-line no-template-curly-in-string
    expect(codes[0].textContent).toContain('greet() { return `Hi, ${this.first}`; }');
    expect(heading.textContent).not.toContain('```');
  });

  it('renders inline code in a SQL question', () => {
    const q = questions.find(x => getCourseForTopic(x.topic) === Course.SQL && /`[^`]+`/.test(x.question) && x.type === QuestionType.MULTIPLE_CHOICE) as unknown as MCQ;
    render(<MultipleChoiceQuestion question={q} onAnswer={() => {}} showHints={false} />);
    const heading = questionHeading();
    expect(codesIn(heading).length).toBeGreaterThan(0);
    expect(heading.textContent).not.toContain('`');
  });

  const optionQuestion = (topic: Topic): MCQ => ({
    id: 'inline-code-option-test',
    type: QuestionType.MULTIPLE_CHOICE,
    difficulty: Difficulty.BEGINNER,
    topic,
    question: 'Pick one.',
    explanation: 'Because.',
    options: [
      { id: 'a', text: 'Use `NVARCHAR` here', isCorrect: true },
      { id: 'b', text: 'Plain option', isCorrect: false },
    ],
  });
  // eslint-disable-next-line testing-library/no-node-access
  const optionLabel = (value: string) => screen.getAllByRole('radio').find(r => (r as HTMLInputElement).value === value)!.closest('label') as HTMLElement;

  it.each([Topic.TSQL_FILTERING, Topic.JS_FUNCTIONS, Topic.PY_BASICS])('renders inline code in a multiple-choice option (%s)', topic => {
    render(<MultipleChoiceQuestion question={optionQuestion(topic)} onAnswer={() => {}} showHints={false} />);
    const option = optionLabel('a');
    expect(codesIn(option).map(c => c.textContent)).toEqual(['NVARCHAR']);
    expect(option.textContent).not.toContain('`');
  });
});

describe('SQL questions show their tables above the code', () => {
  it('a predict question renders its table and the query that reads it', () => {
    const q = byId<PredictQ>('tsql-agg-minmaxavg-predict-1');
    render(<PredictOutputQuestion question={q} onAnswer={() => {}} showHints={false} />);
    expect(screen.getByText('dbo.Payment')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual(['PaymentId', 'Amount']);
    expect(screen.getByText(/FROM dbo\.Payment/)).toBeInTheDocument();
  });

  it('a fill-in-the-blanks question wraps its long lines, so a narrowed column never hides the end of a line with blanks', () => {
    const q = byId<ClozeQ>('tsql-joins-cloze-1');
    render(<ClozeCodeQuestion question={q} onAnswer={() => {}} showHints={false} />);
    expect(screen.getByText('dbo.DimCustomer')).toBeInTheDocument();
    expect(screen.getByRole('figure', { name: 'Code with blanks' })).toHaveClass('wrap');
  });

  it('an MCQ renders its tables and its question text with inline code', () => {
    const q = byId<MCQ>('tsql-joins-cross-mcq-1');
    render(<MultipleChoiceQuestion question={q} onAnswer={() => {}} showHints={false} />);
    expect(screen.getByText('dbo.DimColor')).toBeInTheDocument();
    expect(screen.getByText('dbo.DimSize')).toBeInTheDocument();
    const heading = questionHeading();
    expect(heading.textContent).not.toContain('`');
    expect(codesIn(heading)[0]?.textContent).toContain('CROSS JOIN');
  });
});
