/**
 * Every plain text answer (a typed output, a one-line value, a blank in a
 * line of code) keeps what is typed: the browser does not correct, capitalise
 * or fill it in.
 *
 * Run: npm test -- --testPathPattern=TextAnswer.typing --watchAll=false
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Blank, TextAnswer } from './TextAnswer';

function expectAsTyped(field: HTMLElement) {
  expect(field).toHaveAttribute('autocomplete', 'off');
  expect(field).toHaveAttribute('autocorrect', 'off');
  expect(field).toHaveAttribute('autocapitalize', 'off');
  expect(field).toHaveAttribute('spellcheck', 'false');
}

describe('text answers keep what is typed', () => {
  it('a multi-line answer', () => {
    render(<TextAnswer id="a" label="Your predicted output" value="" onChange={jest.fn()} multiline />);
    expectAsTyped(screen.getByLabelText('Your predicted output'));
  });

  it('a one-line answer', () => {
    render(<TextAnswer id="b" label="Your answer" value="" onChange={jest.fn()} />);
    expectAsTyped(screen.getByLabelText('Your answer'));
  });

  it('a blank in a line of code', () => {
    render(<Blank index={0} count={1} value="" onChange={jest.fn()} widthCh={4} />);
    expectAsTyped(screen.getByRole('textbox', { name: 'Blank 1 of 1' }));
  });

  it('hands on exactly the text that was typed', () => {
    const onChange = jest.fn();
    render(<TextAnswer id="c" label="Your answer" value="" onChange={onChange} multiline />);
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'i dont  KNOW\n  teh answer ' } });
    expect(onChange).toHaveBeenCalledWith('i dont  KNOW\n  teh answer ');
  });
});
