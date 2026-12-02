const actions = {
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
};

export type AssistantReply = {
  content: string;
  avatar: 'explaining' | 'encouraging';
  action: (typeof actions)[AssistantAction];
};

function reply(
  content: string,
  action: AssistantAction,
  avatar: AssistantReply['avatar'] = 'explaining',
): AssistantReply {
  return { content, avatar, action: actions[action] };
}

// Local guidance for workspaces without a configured AI service.
export function getGuidedReply({
  message,
  topic,
  career,
  completedFocus,
  milestones,
}: AssistantRequest): AssistantReply {
  const prompt = message + ' ' + topic;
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
