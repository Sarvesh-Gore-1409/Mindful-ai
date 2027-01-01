import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  AudioLines,
  Copy,
  Expand,
  Heart,
  History,
  Mic,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { accountError, useAccountAccess } from '@/features/auth/account-api';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { VoiceControls, type VoiceHandle } from '@/features/workspace/VoiceControls';
import { useGenZWorkspace } from '../useGenZWorkspace';
import { MessageText } from '../ConversationCard';
import { useFocus } from '@/store/focus-preview.store';
import { LearnerAvatar, MochiAvatar } from './Characters';
import {
  avatars,
  avatarLabels,
  makeMochiReply,
  maxMessages,
  maxThreads,
  newThread,
  redactSensitive,
  starters,
  suggestions,
  welcomeText,
  type Message,
  type MochiPose,
  type MochiWorkspace,
  type Thread,
  type UserAvatar,
} from './conversation';
import { useMochi } from './useMochi';
import { followUpText, liveFallbackReason, requestLiveMochi } from './live';
import './mochi.css';

const MessageCard = lazy(() =>
  import('./Cards').then(({ MessageCard }) => ({ default: MessageCard })),
);

export function MochiChat({ layout = 'inline' }: { layout?: 'inline' | 'expanded' | 'floating' }) {
  const { account } = useAccountAccess();
  const { journey, profile } = useGenZWorkspace();
  const store = useMochi();
  const [params] = useSearchParams();
  const [draft, setDraft] = useState(() => {
    const topic = params.get('topic')?.slice(0, 100);
    return topic
      ? /career|progress|timetable|digital/.test(topic.toLowerCase())
        ? 'Help me with ' + topic
        : 'Explain ' + topic
      : '';
  });
  const [active, setActive] = useState<string>();
  const [sending, setSending] = useState<Message>();
  const [liveOwner, setLiveOwner] = useState<string>();
  const [progressOwner, setProgressOwner] = useState<string>();
  const [liveNotice, setLiveNotice] = useState<{ message: string; prompt: string }>();
  const live = Boolean(account.data && liveOwner === account.data.email);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [options, setOptions] = useState(false);
  const [voice, setVoice] = useState<MochiPose>();
  const [pose, setPose] = useState<MochiPose>();
  const [visible, setVisible] = useState(true);
  const [newBelow, setNewBelow] = useState(false);
  const nearBottom = useRef(true);
  const previousCount = useRef(0);
  const chat = useRef<HTMLElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const speech = useRef<VoiceHandle>(null);
  const voiceDetails = useRef<HTMLDetailsElement>(null);
  const writing = useRef(false);
  const generating = useRef(false);
  const titleId = useId();
  const selected =
    store.value.threads.find((thread) => thread.id === active) ?? store.value.threads[0];
  const lines = selected?.messages ?? [];
  const latest = lines.findLast((line) => line.role === 'mochi');
  const name = account.data?.name || profile.previewName || '';
  const [returning] = useState(() => store.present || Boolean(journey.started || journey.approved));
  const greeting = welcomeText(name, returning);
  const working = store.pending || Boolean(sending);
  const focusStatus = useFocus((state) => state.status);
  const mascot =
    voice ??
    (sending
      ? 'thinking'
      : failure
        ? 'error'
        : focusStatus === 'Running'
          ? 'resting'
          : (pose ?? latest?.pose ?? (latest ? 'idle' : 'greeting')));
  const liveFollowUps = latest?.actions?.map((action) => followUpText[action]) ?? [];
  const relevant = latest?.actions ? liveFollowUps : suggestions(latest?.intent);
  const chips = relevant.length
    ? [...relevant.map((label) => ['✦', label] as const), ...starters]
    : latest
      ? starters
      : [
          ['😊', 'I’m feeling great!'],
          ['😴', 'A little tired'],
          ['😐', 'Just okay'],
          ['🌿', 'Feeling stressed'],
          ...starters,
        ];
  const jump = () => {
    const node = log.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
    nearBottom.current = true;
    setNewBelow(false);
  };

  useEffect(() => {
    if (!chat.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(Boolean(entry?.isIntersecting)),
    );
    observer.observe(chat.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const size = lines.length + Number(Boolean(sending));
      if (nearBottom.current) jump();
      else if (size > previousCount.current || sending) setNewBelow(true);
      previousCount.current = size;
    });
    return () => cancelAnimationFrame(frame);
  }, [lines.length, latest?.id, selected?.id, sending]);

  const persist = async (value: MochiWorkspace) => {
    if (writing.current) return false;
    writing.current = true;
    try {
      await store.save(value);
      setNotice('');
      return true;
    } catch (error) {
      setNotice(accountError(error));
      return false;
    } finally {
      writing.current = false;
    }
  };
  const replaceThread = (thread: Thread) => {
    const threads = store.value.threads;
    const exists = threads.some(({ id }) => id === thread.id);
    return {
      ...store.value,
      threads: exists
        ? threads.map((item) => (item.id === thread.id ? thread : item))
        : [thread, ...threads],
    };
  };
  const send = async (value: string, useLive = live) => {
    if (working || writing.current || generating.current) return;
    const text = redactSensitive(value);
    if (!text) return;
    const thread = selected ?? newThread();

    const user: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      text,
      at: new Date().toISOString(),
    };
    generating.current = true;
    setDraft('');
    setFailure('');
    setLiveNotice(undefined);
    setSending(user);
    let generated: Awaited<ReturnType<typeof requestLiveMochi>> | undefined;
    if (useLive && account.data) {
      try {
        generated = await requestLiveMochi({
          message: text,
          accountEmail: account.data.email,
          conversationId: store.present ? selected?.id : undefined,
          ...(account.data.shareWithAi && progressOwner === account.data.email ? { shareProgress: true } : {}),
        });
      } catch (error) {
        setLiveNotice({ message: liveFallbackReason(error), prompt: text });
      }
    }
    const reply =
      generated ?? makeMochiReply(text, thread.messages, name, params.get('topic') ?? '');
    const mochi: Message = {
      id: reply.id,
      role: 'mochi',
      text: reply.text,
      at: reply.at,
      intent: reply.intent,
      topic: 'topic' in reply ? reply.topic : undefined,
      actions: generated?.actions,
      pose: generated?.pose,
    };
    const saved = await persist(
      replaceThread({
        ...thread,
        title:
          thread.messages.length === 0 && thread.title === 'New conversation'
            ? text.replace(/\s+/g, ' ').slice(0, 70)
            : thread.title,
        messages: [...thread.messages.slice(-(maxMessages - 2)), user, mochi],
      }),
    );
    generating.current = false;
    setSending(undefined);
    if (saved) {
      setActive(thread.id);
      setPose(reply.pose);
    } else setFailure(text);
  };

  const react = (message: Message) => {
    if (!selected || working) return;
    void persist(
      replaceThread({
        ...selected,
        messages: lines.map((line) =>
          line.id === message.id ? { ...line, heart: !line.heart } : line,
        ),
      }),
    );
  };
  const copy = async (message: string) => {
    try {
      await navigator.clipboard.writeText(message);
      setNotice('Reply copied.');
    } catch {
      setNotice('Copy is unavailable here. You can select the message text.');
    }
  };

  return (
    <section
      ref={chat}
      className="mochi-chat mochi-surface"
      aria-labelledby={titleId}
      data-layout={layout}
      data-visible={visible}
    >
      <header className="mochi-header">
        <MochiAvatar pose={mascot} />
        <div className="mochi-header-copy">
          <h2 id={titleId}>Chat with Mochi</h2>
          <p>Your AI companion for learning, focus and growth.</p>
          <span className="mochi-status">
            {live ? 'Live AI · Guided fallback available' : 'Guided chat · Scripted replies'}
          </span>
        </div>
        <div className="mochi-toolbar">
          <button
            className="mochi-icon-button"
            type="button"
            aria-label={voice === 'speaking' ? 'Stop greeting' : 'Speak greeting'}
            onClick={() =>
              voice === 'speaking' ? speech.current?.stop() : speech.current?.speak(greeting)
            }
          >
            <AudioLines size={19} />
          </button>
          {layout !== 'expanded' && (
            <Link
              className="mochi-icon-button"
              to="/dashboard/assistant"
              aria-label="Expand conversation"
            >
              <Expand size={18} />
            </Link>
          )}
          <Dialog open={options} onOpenChange={setOptions}>
            <DialogTrigger asChild>
              <button className="mochi-icon-button" type="button" aria-label="Conversation options">
                <History size={19} />
              </button>
            </DialogTrigger>
            {options && (
              <DialogContent className="mochi-options mochi-surface">
                <DialogTitle>Conversation history</DialogTitle>
                <DialogDescription>Open, rename, or delete a saved chat.</DialogDescription>
                <HistoryOptions
                  key={selected?.id}
                  threads={store.value.threads}
                  selected={selected}
                  pending={working}
                  open={(thread) => {
                    setActive(thread.id);
                    setOptions(false);
                    nearBottom.current = true;
                    if (thread.id === selected?.id) jump();
                  }}
                  create={async () => {
                    const thread = newThread();
                    if (await persist(replaceThread(thread))) {
                      setActive(thread.id);
                      setDraft('');
                      setFailure('');
                      setOptions(false);
                      nearBottom.current = true;
                    }
                  }}
                  rename={async (title) => {
                    if (selected) await persist(replaceThread({ ...selected, title }));
                  }}
                  remove={async (clear) => {
                    if (!selected) return;
                    const threads = clear
                      ? store.value.threads.map((item) =>
                          item.id === selected.id ? { ...item, messages: [] } : item,
                        )
                      : store.value.threads.filter((item) => item.id !== selected.id);
                    if (await persist({ ...store.value, threads })) {
                      if (!clear) setActive(undefined);
                      setFailure('');
                      setOptions(false);
                    }
                  }}
                />
                {notice && <p role="status">{notice}</p>}
                <Link to="/dashboard/settings">Change my illustrated avatar</Link>
              </DialogContent>
            )}
          </Dialog>
          <Sparkles aria-hidden="true" size={19} className="mochi-header-sparkle" />
        </div>
      </header>
      <div
        ref={log}
        className="mochi-log"
        role="log"
        aria-label="Conversation with Mochi"
        tabIndex={0}
        onScroll={(event) => {
          const node = event.currentTarget;
          nearBottom.current = node.scrollHeight - node.clientHeight - node.scrollTop < 70;
          if (nearBottom.current) setNewBelow(false);
        }}
      >
        <MessageRow
          text={greeting}
          role="mochi"
          avatar={store.value.avatar}
          pose={lines.length ? 'idle' : mascot}
          speak={() => speech.current?.speak(greeting)}
          copy={() => void copy(greeting)}
        />
        {lines.map((line, index) => {
          const previousLine = index > 0 ? lines[index - 1] : undefined;
          const promptText = previousLine?.role === 'user' ? previousLine.text : undefined;
          return (
            <MessageRow
              key={line.id}
              text={line.text}
              role={line.role}
              at={line.at}
              avatar={store.value.avatar}
              pose={latest?.id === line.id ? mascot : 'idle'}
              heart={line.heart}
              busy={working}
              onHeart={() => react(line)}
              copy={() => void copy(line.text)}
              speak={() => speech.current?.speak(line.text)}
            >
              {(line.intent || line.actions?.includes('draft-timetable')) && (
                <ExpandableCard
                  key={line.id}
                  line={line}
                  promptText={promptText}
                  newest={line.id === latest?.id}
                  send={(text) => void send(text)}
                  saved={store.value.saved ?? []}
                  onCelebrate={() => setPose('celebrating')}
                  saveTopic={async (topic) => {
                    const saved = store.value.saved ?? [];
                    return persist({
                      ...store.value,
                      saved: [...new Set([...saved, topic])].slice(-20),
                    });
                  }}
                />
              )}
            </MessageRow>
          );
        })}
        {sending && <MessageRow text={sending.text} role="user" avatar={store.value.avatar} />}
        {sending && (
          <div className="mochi-row">
            <MochiAvatar pose="thinking" />
            <div className="mochi-bubble">
              <span className="mochi-typing" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="sr-only">Mochi is preparing a reply</span>
            </div>
          </div>
        )}
      </div>
      <footer className="mochi-footer">
        {newBelow && (
          <div>
            <button className="landing-chip" type="button" onClick={jump}>
              <ArrowDown size={16} /> New message below
            </button>
          </div>
        )}
        <strong>Pick a conversation starter</strong>
        <div className="mochi-starters" aria-label="Conversation starters" tabIndex={0}>
          {chips.map(([icon, label], index) => (
            <button
              type="button"
              key={label + index}
              disabled={working}
              onClick={() => void send(label, liveFollowUps.includes(label) ? false : live)}
            >
              <span aria-hidden="true">{icon} </span>
              {label}
            </button>
          ))}
        </div>
        <form
          className="mochi-compose"
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <label className="sr-only" htmlFor={titleId + '-input'}>
            Message Mochi
          </label>
          <textarea
            ref={input}
            id={titleId + '-input'}
            rows={1}
            maxLength={400}
            placeholder="Tell Mochi what’s on your mind…"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void send(draft);
              }
            }}
          />
          {draft && (
            <button
              className="mochi-icon-button"
              type="button"
              aria-label="Clear message"
              onClick={() => {
                setDraft('');
                input.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          )}
          <button
            className="mochi-icon-button"
            type="button"
            aria-label="Use microphone"
            onClick={() => {
              if (voiceDetails.current) voiceDetails.current.open = true;
              speech.current?.dictate();
            }}
          >
            <Mic size={19} />
          </button>
          <button
            className="mochi-send"
            type="submit"
            aria-label="Send message"
            disabled={working || !draft.trim()}
          >
            <Send size={20} />
          </button>
        </form>
        {account.data && (
          <div className="mochi-muted">
            <label>
              <input
                type="checkbox"
                checked={live}
                disabled={working}
                aria-describedby={titleId + '-live'}
                onChange={(event) => {
                  setLiveOwner(event.target.checked ? account.data?.email : undefined);
                  if (!event.target.checked) setProgressOwner(undefined);
                }}
              />{' '}
              Use live Gemini replies
            </label>
            <small id={titleId + '-live'}>
              Sends your current message to Google.
              {account.data.shareWithAi && ' Your privacy settings also allow recent conversation and selected profile details.'}
            </small>
            {live && account.data.shareWithAi && (
              <label>
                <input
                  type="checkbox"
                  checked={progressOwner === account.data.email}
                  disabled={working}
                  onChange={(event) =>
                    setProgressOwner(event.target.checked ? account.data?.email : undefined)
                  }
                />{' '}
                Include my progress totals when I ask about progress
              </label>
            )}
          </div>
        )}
        {liveNotice && (
          <div role="status" className="mochi-footer-actions">
            <p>{liveNotice.message}</p>
            {live && (
              <button
                type="button"
                disabled={working}
                onClick={() => {
                  setDraft(liveNotice.prompt);
                  input.current?.focus();
                }}
              >
                Retry live reply
              </button>
            )}
          </div>
        )}
        {failure && (
          <div role="alert" className="mochi-footer-actions">
            <p>Message could not be saved.</p>
            <button type="button" disabled={working} onClick={() => void send(failure)}>
              Retry message
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="mochi-muted">
            {notice}
          </p>
        )}
        <details className="mochi-muted" ref={voiceDetails}>
          <summary>Voice settings &amp; playback</summary>
          <VoiceControls
            controls={speech}
            onFeedback={setNotice}
            text={latest?.text ?? greeting}
            onDictate={(text) => setDraft(text.slice(0, 400))}
            onState={setVoice}
            buddy
          />
        </details>
      </footer>
    </section>
  );
}

function MessageRow({
  text,
  role,
  at,
  avatar,
  pose,
  heart,
  onHeart,
  copy,
  speak,
  children,
  busy,
}: {
  text: string;
  role: Message['role'];
  at?: string;
  avatar: UserAvatar;
  pose?: MochiPose;
  heart?: boolean;
  onHeart?: () => void;
  copy?: () => void;
  speak?: () => void;
  children?: ReactNode;
  busy?: boolean;
}) {
  return (
    <article className="mochi-row" data-role={role}>
      {role === 'mochi' ? <MochiAvatar pose={pose} /> : <LearnerAvatar variant={avatar} wave />}
      <div className="mochi-bubble">
        <strong className="mochi-sender">{role === 'mochi' ? 'Mochi' : 'You'}</strong>
        <p className="mochi-message-text">
          <MessageText content={text} />
        </p>
        {children}
        {role === 'mochi' && (
          <div className="mochi-message-tools">
            {onHeart && (
              <button
                className="mochi-icon-button"
                type="button"
                aria-label={heart ? 'Remove heart reaction' : 'Heart this reply'}
                aria-pressed={Boolean(heart)}
                disabled={busy}
                onClick={onHeart}
              >
                <Heart size={17} />
              </button>
            )}
            <button
              className="mochi-icon-button"
              type="button"
              aria-label="Copy response"
              onClick={copy}
            >
              <Copy size={16} />
            </button>
            <button
              className="mochi-icon-button"
              type="button"
              aria-label="Speak response"
              onClick={speak}
            >
              <Volume2 size={17} />
            </button>
            {at && (
              <time dateTime={at}>
                {new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(
                  new Date(at),
                )}
              </time>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

const cardIntents = new Set([
  'career',
  'roadmap',
  'timetable',
  'browsing',
  'scrolling',
  'games',
  'tutor',
  'progress',
  'break',
  'focus',
]);
function ExpandableCard({
  line,
  promptText,
  newest,
  ...props
}: {
  line: Message;
  promptText?: string;
  newest: boolean;
  send: (text: string) => void;
  saved: string[];
  saveTopic: (topic: string) => Promise<boolean>;
  onCelebrate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const canOpen =
    Boolean(line.actions?.includes('draft-timetable')) ||
    Boolean(line.intent && cardIntents.has(line.intent));
  if (!canOpen) return null;
  const card = (newest || open) && (
    <Suspense fallback={<p role="status">Opening card…</p>}>
      <MessageCard message={line} promptText={promptText} {...props} />
    </Suspense>
  );
  return newest ? (
    card
  ) : (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Open {line.intent ?? 'timetable'} card</summary>
      {card}
    </details>
  );
}

function HistoryOptions({
  threads,
  selected,
  pending,
  open,
  create,
  rename,
  remove,
}: {
  threads: Thread[];
  selected?: Thread;
  pending: boolean;
  open: (thread: Thread) => void;
  create: () => Promise<void>;
  rename: (title: string) => Promise<void>;
  remove: (clear: boolean) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState(selected?.title ?? '');
  const search = query.trim().toLowerCase();
  const filtered = threads.filter(
    (thread) =>
      thread.title.toLowerCase().includes(search) ||
      thread.messages.some((line) => line.text.toLowerCase().includes(search)),
  );
  return (
    <div className="stack">
      <label className="field">
        Search conversations
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="mochi-history">
        {filtered.map((thread) => (
          <button
            key={thread.id}
            type="button"
            aria-current={selected?.id === thread.id}
            onClick={() => open(thread)}
          >
            {thread.title}
          </button>
        ))}
      </div>
      {filtered.length === 0 && (
        <p>
          {threads.length
            ? 'No matching conversations.'
            : 'Your saved conversations will appear here.'}
        </p>
      )}
      <button
        type="button"
        disabled={pending || threads.length >= maxThreads}
        onClick={() => void create()}
      >
        <Plus size={15} /> New conversation
      </button>
      {threads.length >= maxThreads && (
        <p>Delete one of your five conversations to start another.</p>
      )}
      {selected && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (title.trim()) void rename(redactSensitive(title).slice(0, 70));
          }}
        >
          <label className="field">
            Conversation name
            <input
              value={title}
              maxLength={70}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <button type="submit" disabled={pending || !title.trim()}>
            Rename conversation
          </button>
        </form>
      )}
      {selected && (
        <div className="mochi-card-actions">
          {([false, true] as const).map((clear) => (
            <AlertDialog key={String(clear)}>
              <AlertDialogTrigger asChild>
                <button type="button" disabled={pending || (clear && !selected.messages.length)}>
                  <Trash2 size={15} /> {clear ? 'Clear messages' : 'Delete conversation'}
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {clear ? 'Clear this conversation?' : 'Delete this conversation?'}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently removes the saved messages from Mochi’s history.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void remove(clear)}>
                    {clear ? 'Clear messages' : 'Delete conversation'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ))}
        </div>
      )}
    </div>
  );
}

export function MochiAvatarSettings() {
  const store = useMochi();
  return (
    <section className="panel stack mochi-surface">
      <h2>My chat avatar</h2>
      <div className="mochi-picker" aria-label="Illustrated chat avatars">
        {avatars.map((avatar) => (
          <button
            type="button"
            key={avatar}
            disabled={store.pending}
            aria-pressed={store.value.avatar === avatar}
            onClick={() => void store.save({ ...store.value, avatar }).catch(() => undefined)}
          >
            <LearnerAvatar variant={avatar} />
            {avatarLabels[avatar]}
          </button>
        ))}
      </div>
      {store.error && <p role="alert">{accountError(store.error)}</p>}
    </section>
  );
}
