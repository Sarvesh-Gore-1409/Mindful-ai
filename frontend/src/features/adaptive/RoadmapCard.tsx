import { BookOpen } from 'lucide-react';
import { buildRoadmap } from './conversation';

const resources = {
  'Software development': {
    lecture: ['Harvard CS50 introductory lectures', 'https://www.youtube.com/watch?v=gmuTjeQUbTM'],
    book: ['Eloquent JavaScript', 'https://eloquentjavascript.net/'],
    practice: [
      'MDN learning exercises',
      'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    ],
  },
  'Game development': {
    lecture: ['Harvard CS50 Game Development lectures', 'https://cs50.harvard.edu/games/'],
    book: ['Game Programming Patterns', 'https://gameprogrammingpatterns.com/'],
    practice: [
      'Godot beginner projects',
      'https://docs.godotengine.org/en/stable/getting_started/first_2d_game/index.html',
    ],
  },
  'UI / UX design': {
    lecture: ['Figma design tutorials', 'https://www.youtube.com/@Figma/playlists'],
    book: ['The Design of Everyday Things', 'https://openlibrary.org/isbn/9780465050659'],
    practice: ['W3C accessibility exercises and guides', 'https://www.w3.org/WAI/fundamentals/'],
  },
  'Data analytics': {
    lecture: ['Harvard CS50 SQL lectures', 'https://cs50.harvard.edu/sql/'],
    book: ['R for Data Science', 'https://r4ds.hadley.nz/'],
    practice: ['SQLBolt exercises', 'https://sqlbolt.com/'],
  },
  'Project management': {
    lecture: [
      'Grow with Google project management lessons',
      'https://www.youtube.com/@GrowWithGoogle/search?query=project%20management',
    ],
    book: ['The Scrum Guide', 'https://scrumguides.org/scrum-guide.html'],
    practice: ['Atlassian Team Playbook exercises', 'https://www.atlassian.com/team-playbook'],
  },
  'Digital marketing': {
    lecture: [
      'Google Search Central lessons',
      'https://www.youtube.com/@GoogleSearchCentral/playlists',
    ],
    book: [
      'Google SEO Starter Guide',
      'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
    ],
    practice: ['Google Skillshop', 'https://skillshop.withgoogle.com/'],
  },
  'Cybersecurity fundamentals': {
    lecture: ['CISA security awareness videos', 'https://www.youtube.com/@CISAgov/playlists'],
    book: ['Security Engineering', 'https://www.cl.cam.ac.uk/~rja14/book.html'],
    practice: ['CISA Secure Our World', 'https://www.cisa.gov/secure-our-world'],
  },
} as const;

export function RoadmapCard({ subject }: { subject: string }) {
  const { title, topics } = buildRoadmap(subject);
  const curated = Object.prototype.hasOwnProperty.call(resources, title)
    ? resources[title as keyof typeof resources]
    : undefined;
  const links = curated
    ? [curated.lecture, curated.book, curated.practice]
    : [
        [
          'Find beginner YouTube lectures',
          'https://www.youtube.com/results?search_query=' +
            encodeURIComponent(title + ' beginner course'),
        ],
        [
          'Find books in Open Library',
          'https://openlibrary.org/search?q=' + encodeURIComponent(title),
        ],
        [
          'Find practice exercises',
          'https://www.oercommons.org/search?f.search=' + encodeURIComponent(title),
        ],
      ];
  return (
    <article className="adaptive-chat-card stack">
      <h3>
        <BookOpen size={19} aria-hidden="true" /> {title} roadmap
      </h3>
      <ol>
        {topics.map((topic) => (
          <li key={topic}>{topic}</li>
        ))}
      </ol>
      <div className="adaptive-resources">
        {links.map(([label, url]) => (
          <a key={label} href={url} target="_blank" rel="noreferrer">
            {label}
          </a>
        ))}
      </div>
    </article>
  );
}
