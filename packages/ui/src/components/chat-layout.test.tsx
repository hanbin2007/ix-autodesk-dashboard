import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chat } from './Chat/Chat';
import { ChatAiMessage } from './Chat/ChatAiMessage';
import { ChatAttachment } from './Chat/ChatAttachment';
import { ChatInput } from './Chat/ChatInput';
import { ChatUserMessage } from './Chat/ChatUserMessage';
import { CssGrid, CssGridItem, cssGridTemplate } from './LayoutGrid/CssGrid';
import { LayoutAuto } from './LayoutGrid/LayoutAuto';
import { Col, LayoutGrid, Row } from './LayoutGrid/LayoutGrid';

/** jsdom has no layout: give the message log a scroll box we control. */
function fakeScrollBox(el: HTMLElement, clientHeight = 200) {
  const box = { top: 0, height: 0 };
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => box.height });
  Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => clientHeight });
  Object.defineProperty(el, 'scrollTop', {
    configurable: true,
    get: () => box.top,
    set: (v: number) => {
      box.top = v;
    },
  });
  return box;
}

describe('Chat', () => {
  it('shows the empty state until the first message, in a named log', () => {
    const { rerender } = render(<Chat emptyState={<p>Ask about the plant</p>} prompt={<ChatInput />} />);
    const log = screen.getByRole('log', { name: 'Conversation' });
    expect(log).toHaveTextContent('Ask about the plant');
    expect(screen.getByRole('textbox', { name: 'Chat input' })).toBeInTheDocument();

    rerender(
      <Chat emptyState={<p>Ask about the plant</p>} prompt={<ChatInput />}>
        <ChatUserMessage message="Which line is slowest?" />
      </Chat>,
    );
    expect(log).not.toHaveTextContent('Ask about the plant');
    expect(log).toHaveTextContent('Which line is slowest?');
  });

  it('follows new messages while at the bottom, stops when scrolled up, and resumes on submit', async () => {
    const user = userEvent.setup();
    function Harness({ count }: { count: number }) {
      return (
        <Chat prompt={<ChatInput />}>
          {Array.from({ length: count }, (_, i) => (
            <ChatAiMessage key={i}>{`Answer ${i + 1}`}</ChatAiMessage>
          ))}
        </Chat>
      );
    }
    const { rerender } = render(<Harness count={1} />);
    const log = screen.getByRole('log');
    const box = fakeScrollBox(log);

    box.height = 1000;
    rerender(<Harness count={2} />);
    await waitFor(() => expect(box.top).toBe(1000));

    // The user scrolls up to read: new content no longer moves the view.
    box.top = 100;
    fireEvent.scroll(log);
    box.height = 1400;
    rerender(<Harness count={3} />);
    await act(async () => {});
    expect(box.top).toBe(100);

    // Sending a prompt jumps back to the newest message.
    const input = screen.getByRole('textbox', { name: 'Chat input' });
    await user.type(input, 'Status of Line 2{Enter}');
    expect(box.top).toBe(1400);
  });

  it('does not scroll when autoScroll is off', async () => {
    const { rerender } = render(
      <Chat autoScroll={false}>
        <ChatAiMessage>One</ChatAiMessage>
      </Chat>,
    );
    const box = fakeScrollBox(screen.getByRole('log'));
    box.height = 900;
    rerender(
      <Chat autoScroll={false}>
        <ChatAiMessage>One</ChatAiMessage>
        <ChatAiMessage>Two</ChatAiMessage>
      </Chat>,
    );
    await act(async () => {});
    expect(box.top).toBe(0);
  });
});

describe('ChatUserMessage', () => {
  it('names the author for screen readers and keeps line breaks in the text', () => {
    render(<ChatUserMessage message={'Line 1\nLine 2'} />);
    expect(screen.getByText('You:', { exact: false })).toHaveClass('ixa-visually-hidden');
    expect(screen.getByText(/Line 1\s+Line 2/)).toHaveClass('messageText');
  });

  it('becomes focusable with actions, and hides the empty action row otherwise', () => {
    const { container, rerender } = render(<ChatUserMessage message="Hi" />);
    const root = container.firstElementChild as HTMLElement;
    expect(root).not.toHaveAttribute('tabindex');
    expect(root.querySelector('.actions')).toHaveAttribute('aria-hidden', 'true');

    rerender(<ChatUserMessage message="Hi" actions={<button type="button">Copy</button>} />);
    expect(root).toHaveAttribute('tabindex', '0');
    expect(root).toHaveClass('hasActions');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
  });

  it('shows attachments above the bubble', () => {
    render(
      <ChatUserMessage
        message="See the log"
        attachments={<ChatAttachment fileName="line-3-log.csv" hideRemoveButton />}
      />,
    );
    expect(screen.getByTitle('line-3-log.csv')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument();
  });
});

describe('ChatAiMessage', () => {
  it('wraps text in a paragraph and shows actions and sources when done', () => {
    render(
      <ChatAiMessage
        actions={<button type="button">Copy</button>}
        sources={<button type="button">2 sources</button>}
      >
        Line 3 runs at 92 %.
      </ChatAiMessage>,
    );
    expect(screen.getByText('Line 3 runs at 92 %.').tagName).toBe('P');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2 sources' })).toBeInTheDocument();
  });

  it('announces loading and hides the actions until the answer is complete', () => {
    const actions = <button type="button">Copy</button>;
    const { container, rerender } = render(<ChatAiMessage status="loading" actions={actions} />);
    expect(screen.getByRole('status')).toHaveTextContent('Generating answer');
    expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();

    rerender(
      <ChatAiMessage status="streaming" actions={actions}>
        Line 3
      </ChatAiMessage>,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute('aria-busy', 'true');
    expect(root.querySelector('.message')).toHaveClass('streaming');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();

    rerender(
      <ChatAiMessage status="default" actions={actions}>
        Line 3 runs at 92 %.
      </ChatAiMessage>,
    );
    expect(root).not.toHaveAttribute('aria-busy');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
  });
});

describe('ChatAttachment', () => {
  it('keeps the extension apart from the name and removes with a named button', async () => {
    const user = userEvent.setup();
    const onRemoveClick = vi.fn();
    render(<ChatAttachment fileName="Shift report 2026-11.pdf" onRemoveClick={onRemoveClick} />);
    expect(screen.getByText('Shift report 2026-11')).toHaveClass('fileNameBase');
    expect(screen.getByText('.pdf')).toHaveClass('fileNameExtension');
    await user.click(screen.getByRole('button', { name: 'Remove Shift report 2026-11.pdf' }));
    expect(onRemoveClick).toHaveBeenCalledTimes(1);
  });

  it('opens a preview only when previewable and uploaded', async () => {
    const user = userEvent.setup();
    const onAttachmentClick = vi.fn();
    const { rerender } = render(
      <ChatAttachment fileName="pump.png" hideRemoveButton onAttachmentClick={onAttachmentClick} />,
    );
    await user.click(screen.getByRole('button', { name: 'pump.png' }));
    expect(onAttachmentClick).toHaveBeenCalledTimes(1);

    rerender(<ChatAttachment fileName="pump.png" hideRemoveButton status="loading" onAttachmentClick={onAttachmentClick} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText(', Uploading')).toHaveClass('ixa-visually-hidden');

    rerender(
      <ChatAttachment
        fileName="pump.png"
        hideRemoveButton
        previewSupported={false}
        onAttachmentClick={onAttachmentClick}
      />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says when an upload failed', () => {
    render(<ChatAttachment fileName="vibration.csv" status="failed" removeAriaLabel="Remove file" />);
    expect(screen.getByText(', Upload failed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove file' })).toBeInTheDocument();
  });
});

describe('ChatInput', () => {
  it('sends with Enter, adds a line with Shift+Enter, and clears itself when uncontrolled', async () => {
    const user = userEvent.setup();
    const onPromptSubmit = vi.fn();
    render(<ChatInput onPromptSubmit={onPromptSubmit} />);
    const input = screen.getByRole('textbox', { name: 'Chat input' });
    await user.type(input, 'Why is M-204 hot?{Shift>}{Enter}{/Shift}Since 06:00');
    expect(input).toHaveValue('Why is M-204 hot?\nSince 06:00');
    expect(onPromptSubmit).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');
    expect(onPromptSubmit).toHaveBeenCalledWith('Why is M-204 hot?\nSince 06:00');
    expect(input).toHaveValue('');
  });

  it('only sends non-blank prompts, from the send button too', async () => {
    const user = userEvent.setup();
    const onPromptSubmit = vi.fn();
    render(<ChatInput onPromptSubmit={onPromptSubmit} />);
    const send = screen.getByRole('button', { name: 'Submit prompt' });
    expect(send).toBeDisabled();
    const input = screen.getByRole('textbox');
    await user.type(input, '   {Enter}');
    expect(onPromptSubmit).not.toHaveBeenCalled();
    await user.type(input, 'Energy today');
    expect(send).toBeEnabled();
    await user.click(send);
    expect(onPromptSubmit).toHaveBeenCalledWith('   Energy today');
    expect(input).toHaveFocus();
  });

  it('leaves a controlled value to the parent', async () => {
    const user = userEvent.setup();
    const sent: string[] = [];
    function Harness() {
      const [value, setValue] = useState('');
      return (
        <ChatInput
          value={value}
          onValueChange={setValue}
          onPromptSubmit={(v) => {
            sent.push(v);
            setValue('');
          }}
        />
      );
    }
    render(<Harness />);
    const input = screen.getByRole('textbox');
    await user.type(input, 'Open alarms{Enter}');
    expect(sent).toEqual(['Open alarms']);
    expect(input).toHaveValue('');

    const onValueChange = vi.fn();
    render(<ChatInput value="Fixed" onValueChange={onValueChange} textareaLabel="Fixed input" />);
    const fixed = screen.getByRole('textbox', { name: 'Fixed input' });
    await user.type(fixed, '!');
    expect(onValueChange).toHaveBeenCalledWith('Fixed!');
    expect(fixed).toHaveValue('Fixed');
  });

  it('turns the send button into a stop button while processing', async () => {
    const user = userEvent.setup();
    const onPromptSubmit = vi.fn();
    const onStop = vi.fn();
    const { rerender } = render(<ChatInput state="processing" defaultValue="Next step" onPromptSubmit={onPromptSubmit} />);
    expect(screen.getByRole('button', { name: 'Stop processing' })).toBeDisabled();
    await user.type(screen.getByRole('textbox'), '{Enter}');
    expect(onPromptSubmit).not.toHaveBeenCalled();

    rerender(<ChatInput state="processing" defaultValue="Next step" onPromptSubmit={onPromptSubmit} onStop={onStop} />);
    await user.click(screen.getByRole('button', { name: 'Stop processing' }));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onPromptSubmit).not.toHaveBeenCalled();
  });

  it('can insert line breaks on Enter and ignores Enter that ends an IME composition', async () => {
    const user = userEvent.setup();
    const onPromptSubmit = vi.fn();
    const { rerender } = render(<ChatInput insertLineBreakOnEnter onPromptSubmit={onPromptSubmit} />);
    await user.type(screen.getByRole('textbox'), 'a{Enter}b');
    expect(screen.getByRole('textbox')).toHaveValue('a\nb');
    expect(onPromptSubmit).not.toHaveBeenCalled();

    rerender(<ChatInput onPromptSubmit={onPromptSubmit} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', isComposing: true });
    expect(onPromptSubmit).not.toHaveBeenCalled();
  });

  it('is fully off when disabled and read-only blocks sending', async () => {
    const user = userEvent.setup();
    const onPromptSubmit = vi.fn();
    const { rerender } = render(<ChatInput disabled defaultValue="Hello" onPromptSubmit={onPromptSubmit} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit prompt' })).toBeDisabled();

    rerender(<ChatInput readOnly defaultValue="Hello" onPromptSubmit={onPromptSubmit} />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('readonly');
    await user.type(input, '{Enter}');
    expect(onPromptSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Submit prompt' })).toBeDisabled();
  });

  it('warns near the character limit and stops at it', async () => {
    const user = userEvent.setup();
    render(<ChatInput characterLimit={10} defaultValue="12345678" />);
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('maxlength', '10');
    expect(screen.queryByText(/limit/)).not.toBeInTheDocument();
    await user.type(input, '9');
    expect(screen.getByText("You're nearing the limit (9 / 10 characters)")).toBeInTheDocument();
    expect(input).toHaveAccessibleDescription("You're nearing the limit (9 / 10 characters)");
    await user.type(input, '0');
    expect(screen.getByText('Character limit reached (10 / 10 characters)')).toBeInTheDocument();
  });

  it('commits a changed value on blur only', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(
      <>
        <ChatInput onCommit={onCommit} />
        <button type="button">Elsewhere</button>
      </>,
    );
    const input = screen.getByRole('textbox');
    await user.click(input);
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(onCommit).not.toHaveBeenCalled();
    await user.type(input, 'Line 1');
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(onCommit).toHaveBeenCalledWith('Line 1');
  });

  it('shows the slots and the disclaimer, and picks files with the attach button', async () => {
    const user = userEvent.setup();
    const onAttach = vi.fn();
    const { container, rerender } = render(
      <ChatInput
        onAttach={onAttach}
        followUp={<button type="button">Show open alarms</button>}
        attachments={<ChatAttachment fileName="log.csv" />}
        end={<button type="button">Voice</button>}
      />,
    );
    expect(screen.getByRole('button', { name: 'Show open alarms' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove log.csv' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voice' })).toBeInTheDocument();
    expect(screen.getByText(/This content is AI-generated/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Attach files' })).toBeEnabled();

    const file = new File(['t,v'], 'trend.csv', { type: 'text/csv' });
    await user.upload(container.querySelector('input[type="file"]') as HTMLInputElement, file);
    expect(onAttach).toHaveBeenCalledWith([file]);

    rerender(<ChatInput disclaimer={null} />);
    expect(screen.queryByText(/This content is AI-generated/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Attach files' })).not.toBeInTheDocument();
  });

  it('leaves out the areas of empty slots', () => {
    const { container } = render(<ChatInput attachments={[]} followUp={false} />);
    expect(container.querySelector('.attachments')).toBeNull();
    expect(container.querySelector('.followUp')).toBeNull();
  });

  it('puts the cursor in the text on a click in the empty part of the box', () => {
    const { container } = render(<ChatInput />);
    fireEvent.mouseDown(container.querySelector('.actionRow') as HTMLElement);
    expect(screen.getByRole('textbox')).toHaveFocus();
  });
});

describe('LayoutGrid', () => {
  it('sets the column count and gutter, and drops the side padding with noMargin', () => {
    const { container } = render(
      <LayoutGrid columns={6} gap="16" noMargin>
        <Row>
          <Col>A</Col>
        </Row>
      </LayoutGrid>,
    );
    const grid = container.firstElementChild as HTMLElement;
    expect(grid).toHaveClass('layoutGrid', 'noMargin');
    expect(grid.style.getPropertyValue('--ix-layout-grid--columns')).toBe('6');
    expect(grid.style.getPropertyValue('--ix-layout-grid--gutter')).toBe('16px');
    expect(screen.getByText('A').parentElement).toHaveClass('row');
  });

  it('sizes columns per breakpoint', () => {
    render(
      <Row>
        <Col size={12} sizeMd="6" sizeLg="auto">
          Sized
        </Col>
        <Col>Share</Col>
      </Row>,
    );
    const sized = screen.getByText('Sized');
    expect(sized).toHaveClass('col', 'size', 'sizeMd', 'sizeLgAuto');
    expect(sized).not.toHaveClass('sizeSm');
    expect(sized.style.getPropertyValue('--ix-col--size')).toBe('12');
    expect(sized.style.getPropertyValue('--ix-col--size-md')).toBe('6');
    expect(screen.getByText('Share').className).toBe('col');
  });
});

describe('LayoutAuto', () => {
  const realMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = realMatchMedia;
  });

  function mockViewport(widthEm: number) {
    window.matchMedia = ((query: string) => {
      const min = Number.parseFloat(/min-width:\s*([\d.]+)/.exec(query)?.[1] ?? '0');
      return {
        matches: widthEm >= min,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      } as MediaQueryList;
    }) as typeof window.matchMedia;
  }

  it('gives children column widths and honours data-colspan', () => {
    mockViewport(60);
    render(
      <LayoutAuto>
        <div>Asset</div>
        <div data-colspan="2">Notes</div>
      </LayoutAuto>,
    );
    expect(screen.getByText('Asset').style.width).toBe('calc(49.95% - 0.5 * var(--ix-layout-grid--gap))');
    expect(screen.getByText('Notes').style.width).toBe('calc(99.9% - 0 * var(--ix-layout-grid--gap))');
  });

  it('uses one column on narrow screens and a custom layout', () => {
    mockViewport(30);
    const { unmount } = render(
      <LayoutAuto>
        <div>Asset</div>
      </LayoutAuto>,
    );
    expect(screen.getByText('Asset').style.width).toBe('calc(99.9% - 0 * var(--ix-layout-grid--gap))');
    unmount();

    mockViewport(100);
    render(
      <LayoutAuto
        layout={[
          { minWidth: '0', columns: 1 },
          { minWidth: '80em', columns: 4 },
        ]}
      >
        <div>Asset</div>
      </LayoutAuto>,
    );
    expect(screen.getByText('Asset').style.width).toBe('calc(24.975% - 0.75 * var(--ix-layout-grid--gap))');
  });
});

describe('CssGrid', () => {
  it('falls back to the next larger template and places items by name', () => {
    const templates = { md: [['a', 'b']], lg: [['a', 'a', 'b']] };
    expect(cssGridTemplate(templates, 'sm')).toEqual([['a', 'b']]);
    expect(cssGridTemplate(templates, 'lg')).toEqual([['a', 'a', 'b']]);
    expect(cssGridTemplate({ sm: [['a']] }, 'md')).toBeUndefined();

    render(
      <CssGrid templates={templates}>
        <CssGridItem itemName="a">Chart</CssGridItem>
      </CssGrid>,
    );
    expect(screen.getByText('Chart')).toHaveClass('cssGridItem');
    expect(screen.getByText('Chart').parentElement).toHaveClass('cssGrid');
  });
});
