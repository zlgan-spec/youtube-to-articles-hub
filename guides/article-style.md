# Article style

The goal: someone who never watches the video gets everything from the article, and it reads as if the speaker wrote it. The two example articles in `content/` show every rule below in practice; open one before writing.

## Voice and fidelity

1. **The speaker's first person.** Write as the speaker ("I", "we"). No narrator: never "the speaker says", "in this video", "a great point here".
2. **Every fact comes from the video.** Names, numbers, tools and claims must be traceable to the transcript or the screen. Do not add outside knowledge, comparisons or examples. Can't verify it? Leave it out and report it.
3. **Keep the speaker's words.** Condense and reorder, but don't swap their terms for synonyms or upgrade plain words into jargon. Memorable lines stay verbatim. Grep your key nouns back against the transcript.
4. **Proper nouns from the screen.** Subtitles and speech-to-text mangle names; what the slide or screen shows wins.
5. **Remove the channel, keep the content.** Delete greetings to viewers, like/subscribe asks, course and community promotion, sponsor reads, "as you can see on screen". Keep the setup and transitions a reader needs to follow the argument.
6. **Fix spoken jumps.** If the speaker skips a step in the logic, add the connecting sentence, using their own material.
7. **Absolute dates.** "In March 2026", never "this month".

## Structure

1. Header, exactly like the examples: `# Title`, then a quote block with a 👉 link to the original video and one italic line: adapted from <date> <speaker>'s video "<original title>", written in the speaker's first person, sections follow the video, click a picture to jump to that moment in the video.
2. Sections `## 1. …`, `## 2. …` follow the video's chapters. Section titles stay close to the video's own wording.
3. Short paragraphs, one or two sentences each. A line break is the default emphasis.
4. Parallel items a reader needs to scan become a list; a contrast of two sentences stays a paragraph. At most two list levels.
5. Three takeaways in the front matter: concrete and specific, each one sentence. Someone who reads only these should know what the video teaches.

## Emphasis

- **Bold** is for a complete sentence a reader should take away: a framework, a question that opens a section, or a conclusion. At most two per section. A bold line that opens a sub-part sits on its own line. Never bold a lone term, a fragment, or a fact label.
- `code` is for commands, file names, settings and skill names, nothing else.

## Figures

1. Add a figure only where text alone would make a reader stop: a framework, a demo screen, a diagram, a trend. If the text already says it, skip the picture.
2. Every screenshot links to its moment: `[![one sentence for the reader](figures/f-0224.jpg)](https://www.youtube.com/watch?v=ID&t=139s)`. The jump goes to the start of the passage that explains it, a few seconds before the frame time.
3. The line before a figure ends with a colon and tells the reader what to look at. The line after says what the picture shows that the text does not; never repeat the words in the image.
4. Alt text is one sentence for a reader, not a file description. No "Source:" lines.
5. Crop off burned-in subtitles and player chrome. Density reference: a 20-minute talk has about 20 figures; a talking-head video fewer.

## Reading, not listening

1. **Gloss before it sticks.** A metaphor, abbreviation or jargon used before the speaker explains it gets a parenthetical of a few words at first use, taken from the speaker's own later explanation: "hand out candy (reward the model)". Don't gloss the article's main subject, common product names or words a reader can guess, and never add a glossary.
2. **Link what is mentioned.** When the speaker names a resource (a repo, a doc, an earlier video) and the link is certain, put it on that sentence. Never invent a URL.
3. **Write for the page.** Replace "now let me show you" and "as I said earlier" with reading equivalents ("as mentioned above"), or just give the content.
4. **Translate carefully.** When the video's language differs from the course language, keep technical terms in the original where the speaker uses them, and convert script (e.g. Traditional → Simplified Chinese) only in your prose, never inside quoted screen text.

## Before you hand it over

- `python3 scripts/check.py` passes.
- Cold-read the whole article once as a newcomer; fix every place you stall.
- Count against the transcript: no section of the video is missing, no claim is invented.
