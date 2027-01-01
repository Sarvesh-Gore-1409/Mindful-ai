# MindfulStep AI design system

The frontend uses Tailwind CSS v4 through the existing Vite plugin. The shadcn/ui registry uses the Radix Nova style, TypeScript, CSS variables, Lucide icons, and the existing `@/` alias. The original stepped-arrow SVG is shared by the favicon and header wordmark.

| Dark token | Color |
| --- | --- |
| Background | `#0B0F19` |
| Card | `#1E293B` |
| Primary | `#00E5FF` |
| Warning | `#FF9100` |
| Reward | `#10B981` |
| Secondary accent | `#818CF8` |
| Foreground | `#F8FAFC` |
| Secondary text | `#CBD5E1` |
| Muted text | `#94A3B8` |
| Border | `#334155` |
| Destructive | `#F87171` |
| Primary button text | `#0B0F19` |

Geist is served locally with system fallbacks. Responsive headings use balanced line wrapping. Timers, metrics, and tables use tabular numerals. The header, dashboard highlights, assistant, focus timer, and career cards use lightly translucent slate surfaces. Solid surfaces support reduced transparency and forced colors. Dialog, drawer, and reward effects are brief and respect reduced motion.

Dark is the default. The page applies the stored preference before rendering React. System mode follows changes to the browser color scheme. Only the theme preference is written to local storage.

## Component inventory

| Role | Installed components |
| --- | --- |
| Actions and content | Button, Card, Badge, Avatar, Separator, Skeleton, Alert, Table, Progress |
| Fields and selection | Input, Label, Textarea, Select, Checkbox, Radio Group, Switch, Slider |
| Overlays and feedback | Dialog, Alert Dialog, Sheet, Dropdown Menu, Tooltip, Sonner |
| Navigation and disclosure | Tabs, Breadcrumb, Sidebar, Scroll Area, Accordion |

The prototype shares the responsive header, dashboard sidebar, shadcn dialogs and sheet, feature headings, focus timer, tapering tracker, offline matcher, career cards, and Recharts metric panels across routes. Analytics charts provide a labeled data table alternative. Forms use visible labels, semantic groups, validation, and keyboard-operable controls.
