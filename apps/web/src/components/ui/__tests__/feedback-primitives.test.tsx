import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../Button.js';
import { EmptyState } from '../EmptyState.js';
import { Modal } from '../Modal.js';
import { Skeleton } from '../Skeleton.js';
import { Toast } from '../Toast.js';

describe('overlay and feedback UI primitives', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Modal when open, closes on Escape or close button, and hides when closed', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal
        open={false}
        title="Delete Account"
        onClose={onClose}
        footer={<Button variant="danger">Confirm</Button>}
      >
        <p>Permanent action</p>
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(
      <Modal
        open
        title="Delete Account"
        onClose={onClose}
        footer={<Button variant="danger">Confirm</Button>}
      >
        <p>Permanent action</p>
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'Delete Account' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders Toast status and alert tones with optional dismiss', () => {
    const onDismiss = vi.fn();
    render(
      <div>
        <Toast message="Saved draft" tone="success" onDismiss={onDismiss} />
        <Toast message="Upload failed" tone="error" />
      </div>,
    );

    expect(screen.getByRole('status').textContent).toContain('Saved draft');
    expect(screen.getByRole('alert').textContent).toContain('Upload failed');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('renders EmptyState and multi-line Skeleton loader', () => {
    render(
      <div>
        <EmptyState
          title="No matched roles yet"
          description="Upload a resume to unlock 6-factor scoring."
          icon={<span>🔍</span>}
          action={<Button>Import CV</Button>}
        />
        <Skeleton lines={3} />
      </div>,
    );

    expect(screen.getByText('No matched roles yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Import CV' })).toBeTruthy();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });
});
