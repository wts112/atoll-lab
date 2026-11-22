import { StrictMode, act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ClipQueue } from '../ClipQueue';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function button(name: string) {
  return screen.getByRole('button', { name }) as HTMLButtonElement;
}

function items() {
  return within(screen.getByRole('list', { name: '页面内复制队列' })).queryAllByRole('listitem');
}

describe('ClipQueue local-only demonstration', () => {
  it('starts empty with explicit local-only disclosure and paste disabled', () => {
    render(<ClipQueue />);
    expect(screen.getByText('演示')).toBeTruthy();
    expect(screen.getByText('仅页面内队列，不读取系统剪贴板')).toBeTruthy();
    expect(screen.getByText(/点击「模拟连续复制 3 次」开始/)).toBeTruthy();
    expect(button('粘贴下一条').disabled).toBe(true);
    expect(items()).toHaveLength(0);
  });

  it('generates exactly three samples, one every 200 ms, and locks controls while generating', () => {
    render(<ClipQueue />);
    const generate = button('模拟连续复制 3 次');
    fireEvent.click(generate);
    expect(generate.disabled).toBe(true);
    expect(button('粘贴下一条').disabled).toBe(true);
    fireEvent.click(generate);
    fireEvent.click(button('粘贴下一条'));
    act(() => vi.advanceTimersByTime(199));
    expect(items()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(1));
    expect(items()).toHaveLength(1);
    expect(items()[0].getAttribute('data-consumed')).toBe('false');
    act(() => vi.advanceTimersByTime(200));
    expect(items()).toHaveLength(2);
    expect(button('粘贴下一条').disabled).toBe(true);
    act(() => vi.advanceTimersByTime(200));
    expect(items()).toHaveLength(3);
    expect(generate.disabled).toBe(false);
    expect(button('粘贴下一条').disabled).toBe(false);
    act(() => vi.advanceTimersByTime(2000));
    expect(items()).toHaveLength(3);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pastes samples FIFO, keeps consumed rows, and explains exhaustion', () => {
    render(<ClipQueue />);
    fireEvent.click(button('模拟连续复制 3 次'));
    act(() => vi.advanceTimersByTime(600));
    const samples = ['把灵感留在这里。', 'npm run build', '周五 15:00，设计评审。'];
    for (const [index, sample] of samples.entries()) {
      fireEvent.click(button('粘贴下一条'));
      expect(screen.getByRole('status').textContent).toContain(sample);
      expect(items()[index].getAttribute('data-consumed')).toBe('true');
      expect(items()[index].classList.contains('clip-item')).toBe(true);
    }
    expect(items()).toHaveLength(3);
    expect(button('粘贴下一条').disabled).toBe(true);
    expect(screen.getByText(/已全部粘贴，可再次模拟/)).toBeTruthy();
  });

  it('replaying clears only this instance’s queue and pasted display', () => {
    render(<ClipQueue />);
    fireEvent.click(button('模拟连续复制 3 次'));
    act(() => vi.advanceTimersByTime(600));
    fireEvent.click(button('粘贴下一条'));
    fireEvent.click(button('模拟连续复制 3 次'));
    expect(items()).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toContain('尚未粘贴');
    act(() => vi.advanceTimersByTime(600));
    expect(items()).toHaveLength(3);
    expect(items().every((item) => item.getAttribute('data-consumed') === 'false')).toBe(true);
  });

  it('cleans up an in-flight sequence on unmount under StrictMode', () => {
    const { unmount } = render(<StrictMode><ClipQueue /></StrictMode>);
    fireEvent.click(button('模拟连续复制 3 次'));
    act(() => vi.advanceTimersByTime(200));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(1000));
    render(<ClipQueue />);
    expect(items()).toHaveLength(0);
  });
});
