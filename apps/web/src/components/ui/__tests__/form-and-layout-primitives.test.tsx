import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Badge } from '../Badge.js';
import { Button } from '../Button.js';
import { Card } from '../Card.js';
import { Input } from '../Input.js';
import { Select } from '../Select.js';
import { Tabs } from '../Tabs.js';
import { Textarea } from '../Textarea.js';

describe('core UI primitives', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Button variants, handles clicks, and disables while loading', () => {
    const onClick = vi.fn();
    render(
      <div>
        <Button variant="primary" icon={<span>*</span>} onClick={onClick}>
          Tailor Resume
        </Button>
        <Button variant="danger" loading>
          Deleting
        </Button>
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tailor Resume' }));
    expect(onClick).toHaveBeenCalledOnce();

    const loadingBtn = screen.getByRole('button', { name: 'Deleting' });
    expect((loadingBtn as HTMLButtonElement).disabled).toBe(true);
    expect(loadingBtn.getAttribute('aria-busy')).toBe('true');
  });

  it('renders Card with title, subtitle, action, and Badge tones', () => {
    render(
      <div>
        <Card
          title="Staff Product Engineer"
          subtitle="Linear · Remote"
          action={<Badge tone="primary">94%</Badge>}
          interactive
        >
          <p>Match details</p>
        </Card>
        <Card>
          <p>Plain card body</p>
        </Card>
      </div>,
    );

    expect(screen.getByText('Staff Product Engineer')).toBeTruthy();
    expect(screen.getByText('Linear · Remote')).toBeTruthy();
    expect(screen.getByText('94%')).toBeTruthy();
    expect(screen.getByText('Plain card body')).toBeTruthy();
  });

  it('switches Tabs cleanly with accessible aria-selected states', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        ariaLabel="Pipeline view"
        value="board"
        onChange={onChange}
        items={[
          { value: 'board', label: 'Board', icon: <span>B</span> },
          { value: 'table', label: 'Table' },
        ]}
      />,
    );

    expect(
      screen.getByRole('tab', { name: 'Board' }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: 'Table' }));
    expect(onChange).toHaveBeenCalledWith('table');
  });

  it('renders Input, Select, and Textarea with labels and accessible error messages', () => {
    render(
      <div>
        <Input label="Email address" error="Invalid email" />
        <Input label="Full name" hint="As shown on your CV" />
        <Input label="City" />
        <Select
          label="Work mode"
          error="Required"
          options={[
            { value: 'remote', label: 'Remote' },
            { value: 'hybrid', label: 'Hybrid' },
          ]}
        />
        <Select
          label="Seniority"
          options={[{ value: 'staff', label: 'Staff' }]}
        />
        <Textarea label="Summary" error="Summary is too long" />
        <Textarea label="Notes" />
      </div>,
    );

    expect(screen.getByLabelText('Email address').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Invalid email')).toBeTruthy();
    expect(screen.getByText('As shown on your CV')).toBeTruthy();
    expect(screen.getByLabelText('City')).toBeTruthy();
    expect(screen.getByLabelText('Work mode').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Seniority')).toBeTruthy();
    expect(screen.getByLabelText('Summary').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Summary is too long')).toBeTruthy();
    expect(screen.getByLabelText('Notes')).toBeTruthy();
  });
});
