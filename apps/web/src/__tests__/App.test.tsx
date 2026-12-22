import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App.js';

describe('App', () => {
  it('renders CareerPilot AI heading and resolved API base URL', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'CareerPilot AI' })).toBeTruthy();
    expect(screen.getByTestId('api-base-url').textContent).toBe('/api');
  });
});
