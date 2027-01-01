import { describe, expect, it } from 'vitest';
import {
  makeMochiReply,
  mochiSchema,
  newThread,
  redactSensitive,
  welcomeText,
  type Message,
} from '@/features/genz/mochi/conversation';
import { genZCareerPaths } from '@/features/genz/careerPaths';
import { chooseQuestions } from '@/features/genz/knowledge/questions';
import { findLesson } from '@/features/genz/mochi/tutor';

describe('Mochi guided conversations', () => {
  it('greets the actual user and follows one question at a time through school, subject and interests', () => {
    const history: Message[] = [];
    const chat = (text: string) => {
      const { id, at, intent, text: answer, topic } = makeMochiReply(text, history, 'Avery');
      history.push(
        { id: crypto.randomUUID(), role: 'user', text, at },
        { id, role: 'mochi', text: answer, at, intent, topic },
      );
      return { intent, answer };
    };
    expect(chat('Hii').answer).toContain('Hii, Avery!');
    expect(chat('It was good').intent).toBe('situation');
    expect(chat('I’m in college').intent).toBe('subject');
    expect(chat('Computer Science').answer).toContain('Computer Science');
    expect(chat('I enjoy gaming').intent).toBe('goal');
    expect(chat('I’m not sure').intent).toBe('career');
    expect(chat('When can I use social media?').intent).toBe('scrolling');
    expect(chat('How much time did I spend scrolling today?').intent).toBe('browsing');
    expect(chat('Create my timetable').intent).toBe('timetable');
    expect(chat('Explain inheritance in Java').intent).toBe('tutor');
    expect(chat('I’m bored').intent).toBe('games');
    expect(chat('Show my progress').intent).toBe('progress');
    expect(welcomeText('', true)).toContain('friend');
  });

  it('validates saved conversations and redacts credentials before storing a message', () => {
    const thread = newThread();
    expect(mochiSchema.safeParse({ threads: [thread], avatar: 'sprout' }).success).toBe(true);
    expect(mochiSchema.safeParse({ threads: [thread], avatar: 'custom' }).success).toBe(false);
    expect(
      mochiSchema.safeParse({ threads: Array.from({ length: 6 }, newThread), avatar: 'sprout' })
        .success,
    ).toBe(false);
    expect(redactSensitive('I could use help.\nPassword: sample-only-secret\nNext sentence')).toBe(
      'I could use help.\nPassword [removed]\nNext sentence',
    );
    expect(redactSensitive('API key = test key')).toBe('API key [removed]');
  });

  it('uses a real animation learning path and a targeted quiz for supported tutor topics', () => {
    expect(genZCareerPaths.find(({ id }) => id === 'animation')?.topics).toContain(
      'Control timing and spacing',
    );
    expect(chooseQuestions('Career concepts', 'animation', false)[0]?.concept).toBe('Keyframes');
    expect(findLesson('inheritance in Java')?.title).toBe('Inheritance in Java');
    expect(findLesson('unknown lesson')).toBeUndefined();
  });
});
