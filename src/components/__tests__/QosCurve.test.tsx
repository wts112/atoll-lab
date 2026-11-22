import { StrictMode, act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QosCurve } from '../QosCurve';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function metric(label: string) {
  return Number.parseFloat(screen.getByLabelText(label).textContent ?? '');
}

describe('QosCurve accessible simulation', () => {
  it('shows the baseline, two-axis legend and honest disclaimer without Canvas2D', () => {
    render(<QosCurve />);
    expect(metric('RTT')).toBe(20);
    expect(metric('速率预算')).toBe(8);
    expect(screen.getByText('演示')).toBeTruthy();
    expect(screen.getByText('模拟数据，算法为 AIMD 令牌桶；不会读取或调整真实网络')).toBeTruthy();
    expect(screen.getByText('RTT · 左轴 · ms')).toBeTruthy();
    expect(screen.getByText('速率预算 · 右轴 · MB/s')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('20.0 ms');
    act(() => vi.advanceTimersByTime(200));
    expect(metric('实际发送速率')).toBe(8);
    expect(metric('本次发送量')).toBeCloseTo(0.8);
  });

  it('drops within a second and automatically recovers within three seconds', () => {
    render(<QosCurve />);
    fireEvent.click(screen.getByRole('button', { name: '注入 25ms 抖动' }));
    expect(metric('RTT')).toBe(45);
    expect(metric('速率预算')).toBe(4);
    act(() => vi.advanceTimersByTime(500));
    expect(metric('速率预算')).toBeLessThan(8);
    expect(metric('实际发送速率')).toBeLessThan(8);
    act(() => vi.advanceTimersByTime(2500));
    expect(metric('RTT')).toBe(20);
    expect(metric('速率预算')).toBe(8);
    expect(screen.getByRole('status').textContent).toContain('已恢复');
  });

  it('repeated injections restart recovery and keep one interval, including StrictMode', () => {
    const { unmount } = render(<StrictMode><QosCurve /></StrictMode>);
    const inject = screen.getByRole('button', { name: '注入 25ms 抖动' });
    fireEvent.click(inject);
    act(() => vi.advanceTimersByTime(500));
    const previous = metric('速率预算');
    fireEvent.click(inject);
    expect(metric('速率预算')).toBeCloseTo(previous * 0.5);
    expect(metric('RTT')).toBe(45);
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(3000));
    expect(metric('速率预算')).toBe(8);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('restores manually and releases the running timer on unmount', () => {
    const { unmount } = render(<QosCurve />);
    fireEvent.click(screen.getByRole('button', { name: '注入 25ms 抖动' }));
    act(() => vi.advanceTimersByTime(200));
    fireEvent.click(screen.getByRole('button', { name: '恢复' }));
    expect(metric('速率预算')).toBe(8);
    expect(metric('RTT')).toBe(20);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pauses when hidden or leaving and resumes without counting the hidden time', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    const { unmount } = render(<QosCurve />);
    fireEvent.click(screen.getByRole('button', { name: '注入 25ms 抖动' }));
    act(() => {
      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(60_000);
    });
    expect(vi.getTimerCount()).toBe(0);
    expect(metric('速率预算')).toBe(4);
    act(() => {
      hidden.mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
      vi.advanceTimersByTime(100);
    });
    expect(metric('速率预算')).toBeCloseTo(4.4);
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect(vi.getTimerCount()).toBe(0);
    act(() => window.dispatchEvent(new Event('pageshow')));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});
