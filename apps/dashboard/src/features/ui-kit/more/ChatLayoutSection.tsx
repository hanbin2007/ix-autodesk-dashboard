import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  Button,
  EmptyState,
  Grid,
  IconButton,
  Input,
  Section,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Textarea,
  Toggle,
} from '@ixa/ui';
import { Chat, ChatAiMessage, ChatAttachment, ChatInput, ChatUserMessage, Col, CssGrid, CssGridItem, LayoutAuto, LayoutGrid, Row } from '@ixa/ui';
import type { ChatAiMessageStatus, ChatAttachmentStatus, LayoutGridGap } from '@ixa/ui';
import { Demo, DemoRow } from '../Demo';

/* ------------------------------------------------------------------------------------------ */
/* Canned answers: the demo assistant knows a few things about the plant. No network.          */
/* ------------------------------------------------------------------------------------------ */

interface CannedAnswer {
  text: string;
  sources: number;
}

const answers: Array<{ match: RegExp; answer: CannedAnswer }> = [
  {
    match: /downtime|stop|slow|line 1/,
    answer: {
      text:
        'Line 1 had the most downtime this week: 3 h 40 min over 11 stops.\n\n' +
        'The transfer robot caused 2 h 05 min of it. Its cycle time is 8 % above plan since Tuesday, ' +
        'and the gripper reports pressure drops before most stops.\n\n' +
        'Line 3 follows with 1 h 15 min, mostly planned tool changes.',
      sources: 3,
    },
  },
  {
    match: /m-204|spindle|temperature|hot|overheat/,
    answer: {
      text:
        'Spindle M-204 is at 73.5 °C, 8.5 °C above its normal range. It started rising at 05:40, ' +
        'right after the coolant pump P-101 switched to its backup.\n\n' +
        'The backup pump delivers 18 l/min instead of 24 l/min. Check the main pump filter first; ' +
        'the last change was 412 h ago.',
      sources: 2,
    },
  },
  {
    match: /alarm/,
    answer: {
      text:
        'There are 7 open alarms: 1 critical, 2 warnings and 4 notes.\n\n' +
        'The critical one is compressed air in hall B at 5.2 bar, below the 5.5 bar limit since 09:12. ' +
        'The warnings are spindle M-204 temperature and a slow cycle on the Line 1 transfer robot.',
      sources: 1,
    },
  },
  {
    match: /energy|power|kwh/,
    answer: {
      text:
        'The plant used 4,820 kWh today, 3 % less than the same weekday last week.\n\n' +
        'Painting uses the most, at 38 %. The compressors ran 1.5 h longer than usual because of the ' +
        'pressure loss in hall B.',
      sources: 2,
    },
  },
];

const fallbackAnswer: CannedAnswer = {
  text:
    'I can answer questions about lines, assets, alarms and energy at the Nuremberg plant. ' +
    'Try asking about downtime on Line 1 or the temperature of spindle M-204.',
  sources: 0,
};

function answerFor(prompt: string): CannedAnswer {
  const p = prompt.toLowerCase();
  return answers.find((a) => a.match.test(p))?.answer ?? fallbackAnswer;
}

const suggestionSets = [
  ['Which line has the most downtime this week?', 'Why is spindle M-204 hot?', 'Summarize the open alarms'],
  ['How much energy did we use today?', 'What stopped Line 1?', 'Which alarms are critical?'],
];

interface Turn {
  id: number;
  role: 'user' | 'ai';
  text: string;
  status?: ChatAiMessageStatus;
  prompt?: string;
  files?: string[];
  sources?: number;
  feedback?: 'up' | 'down';
}

interface DraftFile {
  id: number;
  name: string;
  status: ChatAttachmentStatus;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function copyText(text: string) {
  void navigator.clipboard?.writeText(text).catch(() => {});
}

/* ------------------------------------------------------------------------------------------ */
/* Plant assistant: the whole chat, live                                                       */
/* ------------------------------------------------------------------------------------------ */

function PlantAssistant() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<DraftFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [suggestionSet, setSuggestionSet] = useState(0);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const nextId = useRef(1);
  const activeId = useRef<number | null>(null);
  /** The pending step of the answer being written; Stop cancels it. */
  const streamTimer = useRef<number | undefined>(undefined);
  /** Uploads and the "Copied" feedback. */
  const timers = useRef<number[]>([]);

  const stopStream = () => {
    window.clearTimeout(streamTimer.current);
    streamTimer.current = undefined;
  };
  useEffect(
    () => () => {
      stopStream();
      for (const t of timers.current) window.clearTimeout(t);
    },
    [],
  );

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const updateTurn = (id: number, patch: Partial<Turn>) =>
    setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)));

  /** Waits a moment ("thinking"), then streams the canned answer word by word. */
  const respond = (prompt: string, id: number) => {
    const { text, sources } = answerFor(prompt);
    const tokens = text.split(/(\s+)/);
    activeId.current = id;
    setBusy(true);
    let shown = 0;
    const step = () => {
      shown = Math.min(tokens.length, shown + 2);
      const done = shown >= tokens.length;
      updateTurn(id, {
        text: tokens.slice(0, shown).join(''),
        status: done ? 'default' : 'streaming',
        sources: done ? sources : undefined,
      });
      if (done) {
        streamTimer.current = undefined;
        activeId.current = null;
        setBusy(false);
      } else {
        streamTimer.current = window.setTimeout(step, 45);
      }
    };
    streamTimer.current = window.setTimeout(step, 900);
  };

  const send = (prompt: string) => {
    if (busy) return;
    const sent = files.filter((f) => f.status === 'default').map((f) => f.name);
    const userId = nextId.current++;
    const aiId = nextId.current++;
    setTurns((all) => [
      ...all,
      { id: userId, role: 'user', text: prompt, files: sent },
      { id: aiId, role: 'ai', text: '', status: 'loading', prompt },
    ]);
    setDraft('');
    setFiles([]);
    respond(prompt, aiId);
  };

  const retry = (turn: Turn) => {
    if (busy || !turn.prompt) return;
    updateTurn(turn.id, { text: '', status: 'loading', sources: undefined, feedback: undefined });
    respond(turn.prompt, turn.id);
  };

  const stop = () => {
    stopStream();
    const id = activeId.current;
    if (id !== null) {
      setTurns((all) =>
        all.map((turn) =>
          turn.id === id ? { ...turn, status: 'default', text: turn.text ? `${turn.text} …` : 'Stopped before answering.' } : turn,
        ),
      );
    }
    activeId.current = null;
    setBusy(false);
  };

  const clear = () => {
    stopStream();
    activeId.current = null;
    setBusy(false);
    setTurns([]);
    setFiles([]);
    setDraft('');
  };

  const attach = (picked: File[]) => {
    const added = picked.map((file) => ({ id: nextId.current++, name: file.name, status: 'loading' as const, size: file.size }));
    setFiles((all) => [...all, ...added.map(({ id, name, status }) => ({ id, name, status }))]);
    for (const file of added) {
      later(() => {
        setFiles((all) =>
          all.map((f) => (f.id === file.id ? { ...f, status: file.size > MAX_FILE_SIZE ? 'failed' : 'default' } : f)),
        );
      }, 1200);
    }
  };

  const copy = (turn: Turn) => {
    copyText(turn.text);
    setCopiedId(turn.id);
    later(() => setCopiedId((current) => (current === turn.id ? null : current)), 1500);
  };

  const lastTurn = turns[turns.length - 1];
  const showSuggestions = !busy && (turns.length === 0 || (lastTurn?.role === 'ai' && lastTurn.status === 'default'));

  return (
    <Stack gap={40}>
      <DemoRow>
        <Button variant="secondary" icon="trashcan" disabled={turns.length === 0} onClick={clear}>
          Clear conversation
        </Button>
        <Text variant="body-sm" tone="secondary">
          Answers are canned examples. Files over 5 MB fail to upload.
        </Text>
      </DemoRow>
      <div style={{ height: 600, display: 'flex', justifyContent: 'center', overflowX: 'auto' }}>
        <Chat
          messagesLabel="Conversation with the plant assistant"
          emptyState={
            <EmptyState
              icon="ai"
              title="Ask about the plant"
              description="Lines, assets, alarms and energy at the Nuremberg plant."
            />
          }
          prompt={
            <ChatInput
              value={draft}
              onValueChange={setDraft}
              onPromptSubmit={send}
              state={busy ? 'processing' : 'input'}
              onStop={stop}
              placeholder="Ask about lines, assets, alarms or energy…"
              textareaLabel="Question for the plant assistant"
              onAttach={attach}
              attachments={
                files.length > 0
                  ? files.map((file) => (
                      <ChatAttachment
                        key={file.id}
                        fileName={file.name}
                        status={file.status}
                        onRemoveClick={() => setFiles((all) => all.filter((f) => f.id !== file.id))}
                      />
                    ))
                  : undefined
              }
              followUp={
                showSuggestions && (
                  <>
                    {suggestionSets[suggestionSet].map((s) => (
                      <Button key={s} variant="secondary" onClick={() => send(s)}>
                        {s}
                      </Button>
                    ))}
                    <IconButton
                      icon="refresh"
                      label="Other suggestions"
                      variant="tertiary"
                      onClick={() => setSuggestionSet((i) => (i + 1) % suggestionSets.length)}
                    />
                  </>
                )
              }
            />
          }
        >
          {turns.map((turn) =>
            turn.role === 'user' ? (
              <ChatUserMessage
                key={turn.id}
                message={turn.text}
                attachments={
                  turn.files && turn.files.length > 0
                    ? turn.files.map((name) => <ChatAttachment key={name} fileName={name} hideRemoveButton />)
                    : undefined
                }
                actions={
                  <>
                    <IconButton
                      icon={copiedId === turn.id ? 'single-check' : 'copy'}
                      label={copiedId === turn.id ? 'Copied' : 'Copy'}
                      variant="subtle-tertiary"
                      onClick={() => copy(turn)}
                    />
                    <IconButton
                      icon="pen"
                      label="Edit and send again"
                      variant="subtle-tertiary"
                      disabled={busy}
                      onClick={() => setDraft(turn.text)}
                    />
                  </>
                }
              />
            ) : (
              <ChatAiMessage
                key={turn.id}
                status={turn.status}
                loadingLabel="Checking plant data"
                actions={
                  <>
                    <IconButton
                      icon={copiedId === turn.id ? 'single-check' : 'copy'}
                      label={copiedId === turn.id ? 'Copied' : 'Copy'}
                      variant="subtle-tertiary"
                      onClick={() => copy(turn)}
                    />
                    <IconButton
                      icon="refresh"
                      label="Regenerate"
                      variant="subtle-tertiary"
                      disabled={busy}
                      onClick={() => retry(turn)}
                    />
                    <IconButton
                      icon={turn.feedback === 'up' ? 'thumb-up-filled' : 'thumb-up'}
                      label="Helpful"
                      variant="subtle-tertiary"
                      pressed={turn.feedback === 'up'}
                      onClick={() => updateTurn(turn.id, { feedback: turn.feedback === 'up' ? undefined : 'up' })}
                    />
                    <IconButton
                      icon={turn.feedback === 'down' ? 'thumb-down-filled' : 'thumb-down'}
                      label="Not helpful"
                      variant="subtle-tertiary"
                      pressed={turn.feedback === 'down'}
                      onClick={() => updateTurn(turn.id, { feedback: turn.feedback === 'down' ? undefined : 'down' })}
                    />
                  </>
                }
                sources={
                  turn.sources ? (
                    <Button variant="subtle-tertiary" icon="document">
                      {turn.sources === 1 ? '1 source' : `${turn.sources} sources`}
                    </Button>
                  ) : undefined
                }
              >
                {turn.text}
              </ChatAiMessage>
            ),
          )}
        </Chat>
      </div>
    </Stack>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Smaller demos                                                                               */
/* ------------------------------------------------------------------------------------------ */

const nearLimitText = 'Summarize the night shift alarms on Line 2 and list the three most frequent causes.';

function Caption({ children }: { children: ReactNode }) {
  return (
    <Text variant="body-sm" tone="secondary">
      {children}
    </Text>
  );
}

function ChatInputStates() {
  const [stopped, setStopped] = useState(false);
  return (
    <Grid columns={{ base: 1, lg: 2 }} gap={80}>
      <Stack gap={30}>
        <Caption>Near the character limit</Caption>
        <ChatInput characterLimit={nearLimitText.length + 5} defaultValue={nearLimitText} disclaimer={null} />
      </Stack>
      <Stack gap={30}>
        <Caption>{stopped ? 'Stopped' : 'Processing, with a stop button'}</Caption>
        <ChatInput
          state={stopped ? 'input' : 'processing'}
          onStop={() => setStopped(true)}
          defaultValue="Compare the OEE of Line 1 and Line 3"
          disclaimer={null}
        />
      </Stack>
      <Stack gap={30}>
        <Caption>Read-only</Caption>
        <ChatInput readOnly defaultValue="Show the maintenance history of pump P-101" disclaimer={null} />
      </Stack>
      <Stack gap={30}>
        <Caption>Disabled</Caption>
        <ChatInput disabled disclaimer={null} />
      </Stack>
      <Stack gap={30}>
        <Caption>Enter adds a line, the button sends</Caption>
        <ChatInput insertLineBreakOnEnter minRows={3} placeholder="Write a shift note…" disclaimer={null} />
      </Stack>
      <Stack gap={30}>
        <Caption>With the disclaimer</Caption>
        <ChatInput />
      </Stack>
    </Grid>
  );
}

const sampleAttachments: Array<{ fileName: string; status?: ChatAttachmentStatus; icon?: 'pdf-document' | 'xls-document' }> = [
  { fileName: 'Shift report 2026-11-25.pdf', icon: 'pdf-document' },
  { fileName: 'vibration-M-204.csv', icon: 'xls-document' },
  { fileName: 'pump-P-101-photo.jpg', status: 'loading' },
  { fileName: 'line-3-trend-export.xlsx', status: 'failed' },
];

function AttachmentStates() {
  const [items, setItems] = useState(sampleAttachments);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <Stack gap={40}>
      <DemoRow label="Removable">
        {items.map((item) => (
          <ChatAttachment
            key={item.fileName}
            fileName={item.fileName}
            status={item.status}
            icon={item.icon}
            onRemoveClick={() => setItems((all) => all.filter((i) => i.fileName !== item.fileName))}
          />
        ))}
        {items.length < sampleAttachments.length && (
          <Button variant="tertiary" onClick={() => setItems(sampleAttachments)}>
            Reset
          </Button>
        )}
      </DemoRow>
      <DemoRow label="Preview">
        <ChatAttachment
          fileName="Maintenance plan hall B.pdf"
          icon="pdf-document"
          hideRemoveButton
          onAttachmentClick={() => setOpened('Maintenance plan hall B.pdf')}
        />
        <Caption>{opened ? `Opened ${opened}` : 'Click the file to preview it.'}</Caption>
      </DemoRow>
      <DemoRow label="Sent">
        <ChatAttachment fileName="alarm-log-2026-11-25.csv" icon="xls-document" hideRemoveButton />
      </DemoRow>
    </Stack>
  );
}

function MessageStates() {
  return (
    <Stack gap={90} style={{ maxWidth: 720 }}>
      <ChatUserMessage
        message={'Why did Line 1 stop at 10:20?\nThe operator saw a gripper alarm.'}
        attachments={<ChatAttachment fileName="line-1-alarms.csv" icon="xls-document" hideRemoveButton />}
        actions={<IconButton icon="copy" label="Copy" variant="subtle-tertiary" />}
      />
      <ChatAiMessage
        actions={
          <>
            <IconButton icon="copy" label="Copy" variant="subtle-tertiary" />
            <IconButton icon="refresh" label="Regenerate" variant="subtle-tertiary" />
            <IconButton icon="thumb-up" label="Helpful" variant="subtle-tertiary" />
            <IconButton icon="thumb-down" label="Not helpful" variant="subtle-tertiary" />
          </>
        }
        sources={
          <Button variant="subtle-tertiary" icon="document">
            2 sources
          </Button>
        }
      >
        <h4>Gripper pressure loss on the transfer robot</h4>
        <p>The robot stopped because the gripper pressure fell to 4.1 bar. Three things to check:</p>
        <ul>
          <li>The vacuum hose at the second joint, which was replaced 3 weeks ago</li>
          <li>The compressed air supply in hall A, at 5.9 bar right now</li>
          <li>The gripper pads, at 92 % of their rated cycles</li>
        </ul>
      </ChatAiMessage>
      <ChatAiMessage status="loading" loadingLabel="Checking plant data" />
      <ChatAiMessage status="streaming">The compressed air supply in hall A is at 5.9 bar, which is</ChatAiMessage>
    </Stack>
  );
}

const cellStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 32,
  padding: '4px 8px',
  borderRadius: 2,
  background: 'var(--si-sys-color-background-accent-secondary)',
  color: 'var(--si-sys-color-text-primary)',
  font: 'var(--si-sys-typography-body-sm)',
  textAlign: 'center',
};

function Cell({ children }: { children: ReactNode }) {
  return <div style={cellStyle}>{children}</div>;
}

const gapOptions = [
  { value: '8', label: '8 px' },
  { value: '12', label: '12 px' },
  { value: '16', label: '16 px' },
  { value: '24', label: '24 px' },
] as const;

const columnOptions = [
  { value: '12', label: '12 columns' },
  { value: '6', label: '6 columns' },
  { value: '4', label: '4 columns' },
];

function LayoutGridDemo() {
  const [gap, setGap] = useState<Extract<LayoutGridGap, string>>('24');
  const [columns, setColumns] = useState('12');
  const [noMargin, setNoMargin] = useState(false);
  return (
    <Stack gap={60}>
      <DemoRow>
        <SegmentedControl aria-label="Gap" options={gapOptions} value={gap} onChange={setGap} />
        <Select aria-label="Columns" options={columnOptions} value={columns} onChange={(v) => setColumns(v ?? '12')} width={160} />
        <Toggle label="No margin" checked={noMargin} onChange={setNoMargin} />
      </DemoRow>
      <div style={{ outline: '1px dashed var(--si-sys-color-border-3)' }}>
        <LayoutGrid gap={gap} columns={Number(columns)} noMargin={noMargin}>
          <Row>
            {Array.from({ length: 12 }, (_, i) => (
              <Col key={i} size={1}>
                <Cell>1</Cell>
              </Col>
            ))}
          </Row>
          <Row>
            <Col size={6}>
              <Cell>size 6</Cell>
            </Col>
            <Col size={6}>
              <Cell>size 6</Cell>
            </Col>
          </Row>
          <Row>
            <Col size={4}>
              <Cell>size 4</Cell>
            </Col>
            <Col size={4}>
              <Cell>size 4</Cell>
            </Col>
            <Col size={4}>
              <Cell>size 4</Cell>
            </Col>
          </Row>
          <Row>
            {['Effectiveness', 'Output', 'Energy', 'Alarms'].map((name) => (
              <Col key={name} size={12} sizeMd={6} sizeLg={3}>
                <Cell>{name}: 12, md 6, lg 3</Cell>
              </Col>
            ))}
          </Row>
          <Row>
            <Col size="auto">
              <Cell>auto</Cell>
            </Col>
            <Col>
              <Cell>no size: takes the rest</Cell>
            </Col>
          </Row>
        </LayoutGrid>
      </div>
    </Stack>
  );
}

const assetOptions = [
  { value: 'M-204', label: 'Spindle M-204' },
  { value: 'P-101', label: 'Coolant pump P-101' },
  { value: 'R-12', label: 'Transfer robot R-12' },
];

const priorityOptions = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

function LayoutAutoDemo() {
  return (
    <Stack gap={80}>
      <Stack gap={40}>
        <Caption>Default layout: 1 column, 2 from 48em (768 px). Title and notes span 2.</Caption>
        <LayoutAuto>
          <div data-colspan="2">
            <Input label="Title" defaultValue="Replace bearing on M-204" />
          </div>
          <div>
            <Select label="Asset" options={assetOptions} defaultValue="M-204" />
          </div>
          <div>
            <Select label="Priority" options={priorityOptions} defaultValue="medium" />
          </div>
          <div>
            <Input label="Planned duration" defaultValue="2.5" end="h" />
          </div>
          <div>
            <Input label="Due" type="date" defaultValue="2026-11-28" />
          </div>
          <div data-colspan="2">
            <Textarea label="Notes" rows={3} defaultValue="Vibration above 7.1 mm/s since Tuesday." />
          </div>
        </LayoutAuto>
      </Stack>
      <Stack gap={40}>
        <Caption>Custom layout: 1, 2 from 48em, 4 from 80em (1280 px).</Caption>
        <LayoutAuto
          layout={[
            { minWidth: '0', columns: 1 },
            { minWidth: '48em', columns: 2 },
            { minWidth: '80em', columns: 4 },
          ]}
        >
          {['OEE 76 %', 'Output 1,284 parts', 'Energy 4,820 kWh', 'Open alarms 7'].map((kpi) => (
            <Cell key={kpi}>{kpi}</Cell>
          ))}
        </LayoutAuto>
      </Stack>
    </Stack>
  );
}

function CssGridDemo() {
  return (
    <CssGrid
      templates={{
        sm: [['kpi'], ['trend'], ['alarms']],
        md: [
          ['kpi', 'kpi'],
          ['trend', 'alarms'],
        ],
        lg: [
          ['kpi', 'kpi', 'alarms'],
          ['trend', 'trend', 'alarms'],
        ],
      }}
    >
      <CssGridItem itemName="kpi">
        <Cell>Key figures</Cell>
      </CssGridItem>
      <CssGridItem itemName="trend">
        <Cell>Output trend</Cell>
      </CssGridItem>
      <CssGridItem itemName="alarms">
        <Cell>Alarms</Cell>
      </CssGridItem>
    </CssGrid>
  );
}

/* ------------------------------------------------------------------------------------------ */

/** Gallery: the iX chat family and the iX layout system. */
export function ChatLayoutSection() {
  return (
    <Section
      title="Chat and layout grid"
      description="An AI assistant conversation, and the iX grids for placing content on a page."
    >
      <Demo
        title="Chat"
        description="Messages scroll and follow new content; the prompt stays below. Enter sends, Shift+Enter adds a line."
      >
        <PlantAssistant />
      </Demo>
      <Demo title="Chat messages" description="User prompts in a bubble, answers as plain text with actions and sources.">
        <MessageStates />
      </Demo>
      <Demo title="Chat input" description="Grows with its text up to 6 lines. While an answer is generated, send turns into stop.">
        <ChatInputStates />
      </Demo>
      <Demo title="Chat attachment" description="Files on a prompt: uploading, failed, removable, or with a preview.">
        <AttachmentStates />
      </Demo>
      <Demo
        title="Layout grid"
        description="Rows of columns on a 12-column grid. Sizes can change at sm (up to 768 px), md and lg (above 1280 px)."
      >
        <LayoutGridDemo />
      </Demo>
      <Grid columns={{ base: 1, lg: 2 }} gap={60}>
        <Demo title="Auto layout" description="Equal columns that follow the screen width, for forms and tiles.">
          <LayoutAutoDemo />
        </Demo>
        <Demo title="CSS grid" description="Named areas that move per breakpoint. Resize the window to see it change.">
          <CssGridDemo />
        </Demo>
      </Grid>
    </Section>
  );
}
