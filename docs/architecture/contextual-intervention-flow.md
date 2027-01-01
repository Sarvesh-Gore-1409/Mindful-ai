# Contextual intervention flow

```mermaid
flowchart TD
    Start["Start focus, simulate Instagram, or open demo"] --> Overlay["Scripted assistant with current task"]
    Overlay --> Tutor["Topic and question"]
    Tutor --> Example["Show predefined example"]
    Example --> Return["Dismiss and restore keyboard focus"]
    Overlay --> Reflect["Learning reflection and active-recall quiz"]
    Reflect --> Answer{"Correct sample answer?"}
    Answer -->|Try again| Reflect
    Answer -->|Yes| Reward["Award 50 demo points once and record reflection milestone"]
    Reward --> Return
    Overlay --> Break["Match optional offline activity"]
    Break -->|Start| Pause["Pause focus and start break timer"]
    Pause --> Return
    Break -->|Skip| Return
    Overlay -->|Escape or continue| Return
    Return --> State["Show current focus, break, and reward state"]
```

Focus and break timers measure elapsed time against local deadlines. Pausing retains the remaining time. Resuming constructs a new deadline. Confirming a focus reset clears the deadline and restores the configured duration. Ending a timer early does not award completion points. The dashboard layout clears its interval and visibility listener on unmount, and a remount reconciles the active deadlines.

The overlay presents scripted responses. The sample learning quiz checks a fixed answer and awards the learning reflection milestone separately from career roadmap milestones. The free-text reflection is ungraded and disappears when the dialog closes. The chat page keeps each conversation in component state and clears it when a user selects New conversation or leaves the page. The restricted-app trigger simulates opening Instagram entirely inside the frontend.
