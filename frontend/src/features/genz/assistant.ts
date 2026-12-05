export const actions = {
  timetable: { label: 'Review my timetable', path: '/dashboard/timetable' },
  career: { label: 'Explore careers', path: '/dashboard/career' },
  roadmap: { label: 'Open my roadmap', path: '/dashboard/roadmap' },
  browsing: { label: 'Review my screen time', path: '/dashboard/screen-time' },
  progress: { label: 'Open my progress report', path: '/dashboard/progress' },
  games: { label: 'Choose a mind game', path: '/dashboard/games' },
  focus: { label: 'Start a focus session', path: '/dashboard/focus' },
} as const;

type AssistantAction = keyof typeof actions;

type AssistantRequest = {
  message: string;
  topic: string;
  career: string;
  completedFocus: number;
  milestones: number;
  hinglish?: boolean;
  previous?: string;
};

export type AssistantReply = {
  content: string;
  actionId: AssistantAction;
  avatar: 'explaining' | 'encouraging';
  action: (typeof actions)[AssistantAction];
};

function reply(
  content: string,
  action: AssistantAction,
  avatar: AssistantReply['avatar'] = 'explaining',
): AssistantReply {
  return { content, avatar, actionId: action, action: actions[action] };
}

// Local guidance for workspaces without a configured AI service.
export function getGuidedReply({
  message,
  topic,
  career,
  completedFocus,
  milestones,
  hinglish,
  previous,
}: AssistantRequest): AssistantReply {
  const prompt = message + ' ' + topic;
  if (previous && /remember|what did i say|yaad/i.test(message))
    return reply(
      (hinglish ? 'Haan! Tumne pehle kaha tha: “' : 'You last told me: “') + previous + '”',
      'progress',
    );
  if (hinglish || /kaise|kya|padhai|chahiye|samay|karo/i.test(message)) {
    if (/time|timetable|schedule|routine|samay|kab/i.test(prompt))
      return reply(
        'Chalo, fixed commitments pehle rakho. Phir learning aur break ke liye ek chhota block choose karo.',
        'timetable',
      );
    if (/career|job|skill|padhai/i.test(prompt))
      return reply(
        'Ek chhota project try karo. Dekho kaunsi activity mein interest aata hai, phir agla skill choose karte hain.',
        career ? 'roadmap' : 'career',
      );
    if (/progress|report/i.test(prompt))
      return reply(
        'Nice! Tumne ' +
          completedFocus +
          ' focus sessions aur ' +
          milestones +
          ' milestones complete kiye. Iss hafte ek chhota step repeat karte hain.',
        'progress',
      );
    return reply(
      'Chalo ek chhota goal choose karte hain. Aaj 15 minutes ka focus block try karo aur phir dekho kaisa laga.',
      'focus',
      'encouraging',
    );
  }
  if (/timetable|schedule|adjust|routine/i.test(prompt))
    return reply(
      'Start with a fixed commitment, then protect one realistic learning block and a proper break.',
      'timetable',
    );
  if (/career|job|skill|portfolio/i.test(prompt))
    return career
      ? reply(
          'For ' +
            career +
            ', pick one small project and explain what you learned. Your roadmap suggests a first milestone.',
          'roadmap',
        )
      : reply(
          'Try a small project in two areas you enjoy and compare the activities you would like to repeat.',
          'career',
        );
  if (/screen|scroll|brows|detox/i.test(prompt))
    return reply(
      'Try a planned browsing period after a break or learning session. Compare estimates over several days before adjusting the target.',
      'browsing',
    );
  if (/progress|report|improve/i.test(prompt))
    return reply(
      'Your report shows ' +
        completedFocus +
        ' completed focus sessions and ' +
        milestones +
        ' finished learning milestones. Choose one manageable action to repeat this week.',
      'progress',
    );
  if (/game|quiz|practice|study|learn/i.test(prompt))
    return reply(
      'Write one thing you remember about ' +
        (topic || 'your learning topic') +
        ', check your notes, and revise it. Use a mind game for another practice round.',
      'games',
    );
  return reply(
    'Pick one thing you would like to make easier today. Try working on it for 15 minutes and decide whether you want to continue.',
    'focus',
    'encouraging',
  );
}
