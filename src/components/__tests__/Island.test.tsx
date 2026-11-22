import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { act } from 'react';
import { Island } from '../Island';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('opens module navigation, shows a simulated shelf, and closes with Escape', () => {
  render(<Island pulse={null} />);
  fireEvent.click(screen.getByRole('button', { name: '展开灵动岛' }));
  expect(screen.getByRole('link', { name: '输入判定实验室' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '拖入文件演示' }));
  expect(screen.getByText('3 个示例文件 · 不读取本机文件')).toBeTruthy();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.getByRole('button', { name: '展开灵动岛' })).toBeTruthy();
});

it('returns to sensing after a 2.5 second correction pulse', () => {
  vi.useFakeTimers();
  const { rerender } = render(<Island pulse={null} />);
  rerender(<Island pulse={{ id: 1, text: '建议切换英文态' }} />);
  expect(screen.getByText('建议切换英文态')).toBeTruthy();
  act(() => vi.advanceTimersByTime(2500));
  expect(screen.getByText('感知中')).toBeTruthy();
});
