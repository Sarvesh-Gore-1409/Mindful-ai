const lessons = [
  {
    match: /inheritance|extends/i,
    title: 'Inheritance in Java',
    explanation:
      'Inheritance lets a subclass use behavior from a superclass. A subclass can add methods or override methods that its superclass defines.',
    analogy:
      'Think of a bicycle and an electric bicycle. Both can roll and brake. The electric bicycle adds a motor.',
    code: 'class Bicycle {\n  void brake() { System.out.println("Stopping"); }\n}\n\nclass ElectricBicycle extends Bicycle {\n  void assist() { System.out.println("Motor on"); }\n}',
    example: 'An ElectricBicycle can call brake() even though that method is defined in Bicycle.',
    prompt: 'Which class declares the brake() method?',
    choices: ['ElectricBicycle', 'Bicycle', 'Both classes'],
    answer: 1,
    link: 'https://dev.java/learn/inheritance/',
  },
  {
    match: /arrays?/i,
    title: 'Arrays',
    explanation:
      'An array keeps an ordered set of values. Use an index to read one position. JavaScript and Java use index zero for the first value.',
    analogy:
      'Think of numbered lockers with the labels 0, 1 and 2. The label tells you exactly which locker to open.',
    code: 'const scores = [12, 18, 25];\nconsole.log(scores[1]); // 18',
    example:
      'The last value is scores[scores.length - 1]. Try the same expression with a list of a different length.',
    prompt: 'Which index reads 25 from this array?',
    choices: ['1', '2', '3'],
    answer: 1,
    link: 'https://cs50.harvard.edu/x/weeks/2/',
  },
  {
    match: /flexbox|flex box/i,
    title: 'CSS Flexbox',
    explanation:
      'Flexbox arranges direct children along a main axis. The container controls direction, alignment and space between its items.',
    analogy:
      'Picture tiles arranged along a shelf. You can choose where the group sits and how much space each gap gets.',
    code: '.toolbar {\n  display: flex;\n  gap: 1rem;\n  justify-content: center;\n}',
    example:
      'Try adding flex-direction: column, then observe how the main axis and alignment change.',
    prompt: 'Which declaration adds space between the items?',
    choices: ['display: flex', 'gap: 1rem', 'justify-content: center'],
    answer: 1,
    link: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Flexible_box_layout/Basic_concepts',
  },
] as const;
export const findLesson = (topic: string) => lessons.find((lesson) => lesson.match.test(topic));
