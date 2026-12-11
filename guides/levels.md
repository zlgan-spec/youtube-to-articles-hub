# Levels and reading paths

Two settings in `course.json` answer two different questions:

- `levels`: **how far along is this article?** A property of the article. The sidebar groups articles under one heading per level.
- `paths`: **what should this reader read?** A property of the reader. One question on first visit; each answer has its own required list.

Keep them apart. "For product managers" or "for engineers" is a path, never a level.

## Does this course need levels?

Skip levels when the course has fewer than about six articles, or one topic read front to back. A flat list is easier to scan. Add them when readers start at very different places, or when the course spans several topics.

## Pick one way to split

Use one of these per course; mixing them makes the headings hard to read.

| Split by | Example headings | Fits |
| --- | --- | --- |
| Depth in one topic | Basics → Hands-on → Advanced | One subject, simple to deep |
| Stage of the learner's journey | Understand AI → Make your first thing → Let AI do the work | A from-zero course that crosses several topics |
| Prerequisites | — | Many articles with "read A before B" links. Not supported here: order the articles instead |

## Rules

1. Three or four levels at most, each with at least two articles.
2. Name a level by what the reader can do after it ("Understand what AI can and can't do"), not by a rank ("Beginner"). A short prefix such as `Level 0 ·` is fine.
3. Keep each level's articles together in `lessons`, simple to hard inside a level.
4. When unsure where an article goes, put it in the lower level: a reader who skips it loses less than one who hits it too early.
5. Paths name levels, not numbers, when they can: `"required": ["hands-on", "advanced"]` keeps working when articles are added or reordered. Numbers still work for one-off picks, and the two can be mixed.

## Example

```json
"levels": [
  { "id": "understand", "title": "Level 0 · Understand AI" },
  { "id": "make", "title": "Level 1 · Make your first thing" }
],
"paths": {
  "question": "Where are you starting from?",
  "options": [
    { "id": "zero", "label": "From zero", "required": "all" },
    { "id": "built", "label": "I've already built something with AI", "required": ["make"] }
  ]
},
"lessons": [
  { "dir": "content/…", "short": "…", "level": "understand" },
  { "dir": "content/…", "short": "…", "level": "make" }
]
```

Revisit the split when a level grows past about eight articles or a new kind of reader shows up: split the level, or add a path option.
