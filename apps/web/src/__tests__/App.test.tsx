import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App.js';

describe('App', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders CareerPilot AI inside AppShell with resolved API base URL', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'CareerPilot AI' })).toBeTruthy();
    expect(screen.getByTestId('api-base-url').textContent).toBe('/api');
  });
});
