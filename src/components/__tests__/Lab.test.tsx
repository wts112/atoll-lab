import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { act } from 'react';
import { Lab } from '../Lab';

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('input laboratory', () => {
  it('explains github and leaves me unchanged without editing typed text', () => {
    render(<Lab onDecision={() => {}} />);
    const input = screen.getByLabelText('试着输入几个字母') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'github' } });
    const result = screen.getByRole('region', { name: '最终决策' });
    expect(within(result).getByText('自动纠正')).toBeTruthy();
    expect(input.value).toBe('github');
    fireEvent.change(input, { target: { value: 'me' } });
    expect(within(result).getByText('保守放行')).toBeTruthy();
    expect(within(result).getByText(/共有|歧义/)).toBeTruthy();
  });
  it('lets visitors change simulated mode and app context', () => {
    render(<Lab onDecision={() => {}} />);
    fireEvent.change(screen.getByLabelText('试着输入几个字母'), { target: { value: 'nihao' } });
    fireEvent.click(screen.getByRole('button', { name: '英文态' }));
    const result = screen.getByRole('region', { name: '最终决策' });
    expect(within(result).getByText('自动纠正')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('模拟场景'), { target: { value: 'password' } });
    expect(within(result).getByText('硬性排除')).toBeTruthy();
  });
  it('does not decide or record intermediate IME composition', () => {
    vi.useFakeTimers();
    const onDecision = vi.fn();
    render(<Lab onDecision={onDecision} />);
    const input = screen.getByLabelText('试着输入几个字母');
    fireEvent.compositionStart(input);
    fireEvent.change(input, { target: { value: 'github' } });
    act(() => vi.advanceTimersByTime(700));
    expect(onDecision).not.toHaveBeenCalled();
    expect(screen.getByText('正在组词，暂不判定')).toBeTruthy();
    fireEvent.compositionEnd(input);
    act(() => vi.advanceTimersByTime(500));
    expect(onDecision).toHaveBeenCalledTimes(1);
  });
  it('keeps only five stable judgments, not every keystroke', () => {
    vi.useFakeTimers();
    render(<Lab onDecision={() => {}} />);
    const input = screen.getByLabelText('试着输入几个字母');
    for (const value of ['github', 'npm install', 'useState', 'nihao', 'hELLO', 'user_id']) {
      fireEvent.change(input, { target: { value } });
      act(() => vi.advanceTimersByTime(500));
    }
    const history = screen.getByRole('list', { name: '最近判定' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(5);
    expect(within(history).queryByText('github')).toBeNull();
  });
  it('does not retain inputs in the password demonstration', () => {
    vi.useFakeTimers();
    render(<Lab onDecision={() => {}} />);
    fireEvent.change(screen.getByLabelText('模拟场景'), { target: { value: 'password' } });
    fireEvent.change(screen.getByLabelText('试着输入几个字母'), { target: { value: 'private-example' } });
    act(() => vi.advanceTimersByTime(500));
    expect(within(screen.getByRole('list', { name: '最近判定' })).queryByText('private-example')).toBeNull();
  });
});
