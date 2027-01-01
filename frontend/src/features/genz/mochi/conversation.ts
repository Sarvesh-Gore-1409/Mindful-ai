import { z } from 'zod';
import { assistantActionSchema, getGuidedReply } from '../assistant';

export const intentSchema = z.enum([
  'checkin',
  'situation',
  'subject',
  'interests',
  'goal',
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
  'general',
]);
export type Intent = z.infer<typeof intentSchema>;
export const avatars = ['sprout', 'star', 'sun'] as const;
export const avatarLabels = { sprout: 'Sprout', star: 'Star', sun: 'Sun' } as const;
export type UserAvatar = (typeof avatars)[number];
export const livePoseSchema = z.enum(['explaining', 'encouraging', 'happy', 'resting']);
export const liveActionSchema = z.enum([
  'explore-careers',
  'draft-timetable',
  'review-roadmap',
  'plan-focus',
  'take-break',
  'explain-concept',
]);
export type LiveAction = z.infer<typeof liveActionSchema>;
const poseSchema = z.enum([
  'idle',
  'greeting',
  'listening',
  'thinking',
  'speaking',
  'happy',
  'encouraging',
  'celebrating',
  'explaining',
  'resting',
  'error',
]);
export type MochiPose = z.infer<typeof poseSchema>;
const shortText = z.string().trim().min(1).max(400);
const id = z.uuid();
export const maxThreads = 5;
export const maxMessages = 20;
export const messageSchema = z.object({
  id,
  role: z.enum(['user', 'mochi']),
  text: shortText,
  at: z.iso.datetime(),
  intent: intentSchema.optional(),
  topic: z.string().trim().min(1).max(100).optional(),
  heart: z.boolean().optional(),
  actions: z.array(liveActionSchema).max(4).optional(),
  pose: livePoseSchema.optional(),
});
export type Message = z.infer<typeof messageSchema>;
export const threadSchema = z.object({
  id,
  title: z.string().trim().min(1).max(70),
  messages: z.array(messageSchema).max(maxMessages),
});
export type Thread = z.infer<typeof threadSchema>;
export const mochiSchema = z.object({
  revision: z.number().int().min(0).max(1_000_000_000).optional(),
  threads: z.array(threadSchema).max(maxThreads),
  avatar: z.enum(avatars),
  saved: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
});
export type MochiWorkspace = z.infer<typeof mochiSchema>;
export const emptyMochi: MochiWorkspace = { threads: [], avatar: 'sprout' };
export const newThread = (): Thread => ({
  id: crypto.randomUUID(),
  title: 'New conversation',
  messages: [],
});

export const replySchema = z.object({
  id,
  text: shortText,
  intent: intentSchema,
  pose: poseSchema,
  topic: z.string().trim().min(1).max(100).optional(),
  suggestedReplies: z.array(z.string().min(1).max(80)).max(4),
  at: z.iso.datetime(),
});

export const starters = [
  ['👋', 'Hi Mochi!'],
  ['🎯', 'Help me discover my career'],
  ['📅', 'Create my timetable'],
  ['📚', 'What should I learn today?'],
  ['📱', 'Show my screen time'],
  ['🎮', 'Let’s play a knowledge game'],
  ['🧠', 'Help me understand a concept'],
  ['🌱', 'Help me improve my habits'],
  ['📊', 'Show my progress'],
  ['☕', 'I need a break'],
] as const;
const followUps: Partial<Record<Intent, string[]>> = {
  checkin: ['I’m feeling great!', 'A little tired', 'Just okay', 'Feeling stressed'],
  situation: ['I’m in school', 'I’m in college', 'I’m working', 'Just exploring'],
  interests: ['Coding', 'Gaming', 'Design', 'Problem-solving'],
  goal: ['I know what I want to do', 'I’m still exploring', 'Help me discover my career'],
  career: ['Show my learning roadmap', 'Create my timetable'],
  roadmap: ['Create my timetable', 'Let’s play a knowledge game'],
  browsing: ['When can I use social media?', 'I need a break'],
  progress: ['Plan tomorrow', 'What should I learn today?'],
  tutor: ['Explain inheritance in Java', 'Explain arrays', 'Explain CSS Flexbox'],
};
export const suggestions = (intent?: Intent) => (intent ? (followUps[intent] ?? []) : []);

export function redactSensitive(value: string) {
  return value
    .replace(
      /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/g,
      '[private key removed]',
    )
    .replace(
      /\b(?:eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{30,}|sk-[0-9A-Za-z_-]{16,})(?![\w-])/g,
      '[token removed]',
    )
    .replace(
      /\b(password|passphrase|api[ _-]?key|access[ _-]?token)\s*(?::|=|\bis\b)\s*[^\n]+/gi,
      '$1 [removed]',
    )
    .trim()
    .slice(0, 400);
}

export function welcomeText(name: string, returning: boolean) {
  const who = name || 'friend';
  return returning
    ? 'Hey, ' + who + '! Welcome back! Ready to take another mindful step today?'
    : 'Hey, ' +
        who +
        '! 👋 How are you feeling today? Let’s create a routine that gives you time for your studies, your interests, and your career goals.';
}

export function makeMochiReply(input: string, history: Message[], name: string, topicHint = '') {
  const previous = history.findLast((line) => line.role === 'mochi');
  const topic = input
    .match(/^(?:explain|teach me|help me understand|ask mochi about)\s+(.+)/i)?.[1]
    ?.replace(/[?.!]+$/, '')
    .slice(0, 100);
  const match = (pattern: RegExp) => pattern.test(input);
  const reply = (text: string, intent: Intent, pose: MochiPose = 'explaining', subject?: string) =>
    replySchema.parse({
      id: crypto.randomUUID(),
      text,
      intent,
      pose,
      topic: subject,
      suggestedReplies: suggestions(intent),
      at: new Date().toISOString(),
    });
  if (match(/^(?:h[ie]+|hello|hey)(?:\s+mochi)?[!.?\s👋]*$/iu))
    return reply(
      'Hii, ' + (name || 'friend') + '! 👋 So good to see you! How has your day been?',
      'checkin',
      'greeting',
    );
  if (match(/\b(when.*(?:scroll|social)|scrolling planner|plan.*browsing)\b/i))
    return reply(
      'Let’s find a recreational window using your timetable. You can review the duration and placement before you save it.',
      'scrolling',
    );
  if (match(/\b(timetable|daily routine|plan tomorrow|schedule|reschedul\w*|golden study)\b/i))
    return reply(
      'Let’s build your routine one choice at a time. We can start with your career goal, or keep it open while you explore.',
      'timetable',
    );
  if (
    match(
      /\b(screen time|scroll(?:ing|ed)?|websites?|digital habits|social media|how much.*learn)\b/i,
    )
  )
    return reply('Here’s the digital balance from the activity you’ve recorded.', 'browsing');
  if (match(/\b(game|games|bored|play|brain break)\b/i))
    return reply(
      'Want to practice a concept while you take a short break? Pick one of these knowledge games.',
      'games',
      'happy',
    );
  if (match(/\b(progress|perform|report|achievements?|xp|reflect|review my day)\b/i))
    return reply(
      'Here’s what your workspace recorded today. Take a moment to notice what you did.',
      'progress',
      'celebrating',
    );
  if (match(/\b(break|rest|habits)\b/i))
    return reply(
      'A little breathing room can help. Would you like an offline break or a short focus session?',
      'break',
      'encouraging',
    );
  if (match(/\b(roadmap|what should i learn)\b/i))
    return reply('Let’s look at the next concept you can learn at your own pace.', 'roadmap');
  if (topic || match(/\b(tutor|concept|quiz)\b/i)) {
    const subject = topic === 'a concept' ? undefined : topic;
    return reply(
      subject
        ? 'Let’s work through ' + subject + ' with an example and a practice question.'
        : 'Which concept should we work through together?',
      'tutor',
      'explaining',
      subject,
    );
  }
  if (previous?.intent === 'tutor' && !previous.topic)
    return reply(
      'Let’s try an example for ' + input.slice(0, 100) + '.',
      'tutor',
      'explaining',
      input.slice(0, 100),
    );
  if (
    match(
      /\b(career|job|confused|unsure|game development|software engineering|software developer|3d animation|ui.?ux|cybersecurity)\b/i,
    )
  )
    return reply(
      'Let’s compare a few directions. Which one uses the skills you’d enjoy practicing?',
      'career',
      'encouraging',
      input.slice(0, 100),
    );
  if (match(/^(?:i[’']m )?(?:feeling great|a little tired|just okay|feeling stressed)[!.]?$/i))
    return reply(
      match(/stress|tired/i)
        ? 'Thanks for telling me. We can keep today’s plan gentle and leave a little room to rest. Would you like to plan your day?'
        : 'Thanks for checking in. Want to make time for one thing that matters to you today?',
      'general',
      'encouraging',
    );
  const skip = match(/\b(skip|prefer not to say)\b/i);
  if (
    previous?.intent === 'checkin' ||
    (!previous && match(/\b(good|fine|rough|tired|doing well)\b/i))
  )
    return reply(
      (skip
        ? 'Of course.'
        : match(/\b(good|great|lovely|well)\b/i)
          ? 'That’s lovely to hear!'
          : 'Thanks for sharing that.') +
        ' Are you in school, college, working or exploring something new?',
      'situation',
      'encouraging',
    );
  if (previous?.intent === 'situation' || match(/\b(in college|in school|i.m working)\b/i))
    return reply(
      skip
        ? 'What do you enjoy doing in your free time?'
        : match(/working/i)
          ? 'What kind of work or projects do you spend time on?'
          : 'What are you studying or exploring right now?',
      skip ? 'interests' : 'subject',
    );
  if (previous?.intent === 'subject')
    return reply(
      skip
        ? 'What kinds of activities do you enjoy?'
        : 'Thinking about ' + input.slice(0, 80) + ', which part interests you most?',
      'interests',
    );
  if (previous?.intent === 'interests')
    return reply(
      'Have you thought about what you’d like to do in the future?',
      'goal',
      'encouraging',
    );
  if (previous?.intent === 'goal') {
    const interest = history.findLast(
      (line, index) => line.role === 'user' && history[index - 1]?.intent === 'interests',
    )?.text;
    return reply(
      'Here are some possibilities to compare before you decide.',
      'career',
      'encouraging',
      (interest ?? input).slice(0, 100),
    );
  }
  const fallback = getGuidedReply({
    message: input,
    topic: topicHint,
    career: '',
    completedFocus: 0,
    milestones: 0,
  });
  const action = assistantActionSchema.parse(fallback.actionId);
  return reply(
    action === 'progress' ? 'Let’s check the progress you’ve actually recorded.' : fallback.content,
    action,
    fallback.avatar,
  );
}
