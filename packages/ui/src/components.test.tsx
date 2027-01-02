import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  Button,
  GlassSurface,
  LookProvider,
  SegmentedControl,
  SettingRow,
  type LookPreferences,
} from './index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sizes = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
] as const;
type Size = (typeof sizes)[number]['value'];

function SizeSetting({ onChange }: { onChange?: (value: Size) => void }) {
  const [value, setValue] = useState<Size>('medium');
  return (
    <SettingRow label="Size" hint="How big widgets are.">
      {({ labelId, hintId }) => (
        <SegmentedControl
          options={sizes}
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange?.(next);
          }}
          labelledBy={labelId}
          describedBy={hintId}
        />
      )}
    </SettingRow>
  );
}

describe('SegmentedControl in a SettingRow', () => {
  it('is a named, described radio group with one option checked', () => {
    render(<SizeSetting />);
    const group = screen.getByRole('radiogroup', { name: 'Size' });
    expect(group.getAttribute('aria-describedby')).toBe(
      screen.getByText('How big widgets are.').id,
    );
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('aria-checked'))).toEqual(
      ['false', 'true', 'false'],
    );
  });

  it('selects on click', async () => {
    const onChange = vi.fn();
    render(<SizeSetting onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Large' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('large');
    expect(screen.getByRole('radio', { name: 'Large' }).getAttribute('aria-checked')).toBe('true');
  });

  it('is a single tab stop and moves the selection with arrow keys', async () => {
    render(<SizeSetting />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Medium' }));

    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Large' }));
    expect(screen.getByRole('radio', { name: 'Large' }).getAttribute('aria-checked')).toBe('true');

    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Small' }));

    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Large' }));

    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Small' }));

    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Large' }));

    await userEvent.tab();
    expect(document.activeElement).toBe(document.body);
  });

  it('omits the description when there is no hint', () => {
    render(
      <SettingRow label="Size">
        {({ labelId, hintId }) => (
          <SegmentedControl
            options={sizes}
            value="small"
            onChange={() => undefined}
            labelledBy={labelId}
            describedBy={hintId}
          />
        )}
      </SettingRow>,
    );
    expect(screen.getByRole('radiogroup').hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('Button', () => {
  it('does not submit forms unless asked to', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('button');
  });

  it('calls its handler and respects disabled', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('GlassSurface', () => {
  it('renders the requested element and level', () => {
    render(
      <GlassSurface as="section" level="card" aria-label="Sample">
        content
      </GlassSurface>,
    );
    const surface = screen.getByRole('region', { name: 'Sample' });
    expect(surface.tagName).toBe('SECTION');
    expect(surface.className).toBe('ae-glass ae-glass--card');
  });
});

describe('LookProvider', () => {
  function stubSystem(matching: string[]) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: matching.includes(query),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  }

  const look = () => {
    const { appearance, motion, transparency } = document.documentElement.dataset;
    return { appearance, motion, transparency };
  };

  it('applies explicit preferences to the document root', () => {
    const preferences: LookPreferences = {
      appearance: 'amoled',
      motion: 'reduced',
      transparency: 'reduced',
    };
    render(<LookProvider preferences={preferences}>content</LookProvider>);
    expect(look()).toEqual({ appearance: 'amoled', motion: 'reduced', transparency: 'reduced' });
  });

  it('follows the operating system when asked to', () => {
    stubSystem(['(prefers-color-scheme: dark)', '(prefers-reduced-motion: reduce)']);
    render(
      <LookProvider
        preferences={{ appearance: 'system', motion: 'system', transparency: 'system' }}
      >
        content
      </LookProvider>,
    );
    expect(look()).toEqual({ appearance: 'dark', motion: 'reduced', transparency: 'full' });
  });

  it('falls back to a light, animated, translucent look without matchMedia', () => {
    render(
      <LookProvider
        preferences={{ appearance: 'system', motion: 'system', transparency: 'system' }}
      >
        content
      </LookProvider>,
    );
    expect(look()).toEqual({ appearance: 'light', motion: 'full', transparency: 'full' });
  });
});
