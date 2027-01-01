# Onboarding and dashboard flow

```mermaid
flowchart TD
    Landing --> Welcome
    Welcome --> Experience["Student or Knowledge Worker"]
    Experience --> Direction{"Clear career target?"}
    Direction -->|Yes| Target["Career target, goals, skills, learning time"]
    Direction -->|Explore| Quiz["Interests, preferred work, daily learning time"]
    Quiz --> Suggestions["Rule-based career suggestions and sample milestones"]
    Target --> Wellness["Focus, schedule, browsing target, breaks, reminders"]
    Suggestions --> Wellness
    Wellness --> Summary["Review choices"]
    Summary --> Dashboard["Personalized dashboard"]
    Dashboard --> Settings["Change experience or reopen onboarding"]
    Settings --> Experience
```

The experience is a preference the user selects. Student views prioritize study sessions, exam milestones, and subject planning. Knowledge-worker views prioritize project focus, professional learning, and digital boundaries. Sample stress and balance values are illustrative self-reports. The dashboard labels sample metrics and displays local progress where the user has completed a demo activity.

The discovery engine gives each path two points for every matching interest and one point for a matching work preference. It sorts by match score, suggests up to three positive matches, and uses a fixed order to break ties. The career and roadmap routes share the same path catalog. The selected daily learning duration sets milestone estimates. The quiz is exploratory and the roadmap is illustrative.

The detox preview starts on Week 2, Gentle Nudges, with sample data. Users can inspect all three weeks, mark milestones complete, pause or resume the plan, and adjust each daily target. The onboarding recreational browsing goal updates the Week 2 target when edited. Website labels affect the local preference grid. The offline matcher filters by time, activity, energy, and setting. Users can skip, change, start, or end a break.

| Completion | Demonstration points |
| --- | ---: |
| Focus timer finishes | 25 |
| Correct answer to the sample learning quiz | 50 |
| Offline timer finishes | 15 |
| Roadmap milestone completed | 30 |
| Optional sample weekly challenge | 100 |

The ledger deduplicates by reward type and completion event. The sample weekly challenge unlocks after a focus session, an offline break, and a roadmap milestone. Rewards and achievements reset when the page reloads.
