# Question wording

Players see the wording in `packages/shared/src/packs/wording.ts`. The pack files keep the
original text (`judgeText`), which answer judging still reads.

## Rules

1. One form: "Name a/an <singular thing> <constraint>."
2. One idea, plain words, aim for 12 words or fewer.
3. Drop words nobody can judge (famous, iconic, legendary, classic, great, popular, major,
   notable) unless dropping them changes which answers are right. "Classic" stays in the two
   literature questions for that reason.
4. Avoid "and/or", "&", slashes and parentheses. Keep them only when scope needs them
   (names such as R&B, K-Pop/J-Pop lists, CI/CD).
5. State the scope (country, sport, franchise, time limit). Never narrow or widen it.
6. Prefer positive phrasing.
7. If the text and its answer list disagree, do not guess: list it below.

## Why

Players have 20-30 seconds, so the question must be read once. Haladyna, Downing and
Rodriguez (2002), a review of item-writing guidelines, advise brief, positively worded stems,
one idea per item, no window dressing and no trick wording. That research is about
multiple-choice tests, so applying it to typed trivia is our inference. Removing "famous"-type
words is our own judgement, not a finding from the paper.

## Examples

| Before | After |
| --- | --- |
| Countries ending with the letter A | Name a country ending in the letter A. |
| Sovereign countries in Africa | Name a country in Africa. |
| NBA basketball franchises (all 30 teams) | Name an NBA basketball team. |
| Famous football (soccer) clubs worldwide | Name a soccer club. |
| Movies with a one-word title (2000 or earlier) | Name a movie from 2000 or earlier with a one-word title. |
| Science fiction (Sci-Fi) movies | Name a science fiction movie. |
| Albums that sold 30M+ copies worldwide | Name an album that sold at least 30 million copies worldwide. |
| Hip-hop artists & rap groups | Name a hip-hop artist or rap group. |
| Primates (apes, monkeys & lemurs) | Name a primate, such as an ape, monkey or lemur. |
| English palindromes (read the same backwards) | Name an English word that reads the same backwards. |
| Collective nouns for animals | Name a word for a group of animals. |
| Non-MCU superhero movies | Name a superhero movie outside the Marvel Cinematic Universe. |
| Animals with shells or carapaces | Name an animal with a shell. |
| Historic capitals that are no longer national capitals | Name a city that used to be a national capital. |
| Name a famous Nollywood movie | Name a Nollywood movie. |

## For the owner: text and answer list disagree

Only questions that looked doubtful had their answers checked, so this list may not be complete.

| Question id | Shown now | Problem |
| --- | --- | --- |
| korea-history-titles | Name a Korean dynasty, kingdom or ruler. | Answers include titles and classes (Wang, Seja, Yangban, Hwarang) and Admiral Yi. |
| korea-culture-food | Name a Korean dish or street food. | Answers include a drink (Soju), a sauce (Gochujang) and a meal style (Korean BBQ). |
| movies-world-african-cinema | Name an African or international movie. | Answers look like "non-Hollywood films"; "international" is unclear. |
| sports-cricket-world | Name a cricket-playing country or a cricketer. | Two different kinds of answer in one question. |
| hw-v2-printing-3d-hardware | Name a part of a printer or 3D printer. | Answers include whole printers (Inkjet, Laser Printer, Plotter). |
| random-v2-spacecraft-rockets | Name a space telescope, rocket or probe. | Answers include crewed craft and a station (ISS, Challenger, Apollo 11). |
| korea-v2-transit-icons | Name a South Korean train station, airport or transit service. | "Transit icons" also covers a fare card (T-money). |
| heroes-v2-indie-non-big-two | Name a superhero who is not from Marvel or DC. | Answers include villains (Homelander, Omni-Man). |
| nigeria-v2-highlife-juju-fuji | Name a Nigerian highlife, juju, Afrobeat or fuji musician. | Answers include other styles (Majek Fashek, reggae). |
| sports-nba-quadruple-double | Name an NBA player who scored at least 60 points in a game. | Text and answers agree, but the id says quadruple-double. |
