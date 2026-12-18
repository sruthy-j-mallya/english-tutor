# English Steps

A no-build web app that teaches English to non-native learners, step by step.

| Level | What it teaches | Activities |
|---|---|---|
| 1. Letters and sounds | Letter names and phonic sounds | Alphabet board, Listen and pick, First letter, Big and small letters (memory game) |
| 2. Blending sounds | Joining sounds into CVC words | Blend the sounds, Hear and choose, Missing sound |
| 3. Simple words | Reading 52 everyday words and their meanings | Word cards, Picture match, Word bingo, Word search, Unscramble |
| 4. Making sentences | Word order and sentence parts | Parts of a sentence + builder, Jumbled sentences, Fill the gap, Picture and sentence |
| 5. Reading paragraphs | Reading comprehension | Story time (6 graded stories with read-aloud and questions), Story order |

The home page has a four-question check that suggests a starting level.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

Speech uses the browser's built-in voice (Web Speech API), so sounds vary a little by device.
Stars are saved in `localStorage` on the learner's device.

## Add content

All lessons live in `js/data.js`: add letters, words, sentences, gap-fills, stories or
sequence stories there, and every activity picks them up.
