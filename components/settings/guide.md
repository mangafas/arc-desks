# settings

What a calculation can be told: numbers, choices, dates and switches, each with its usual value. On a page that has the whole
window they are a panel at the right that opens and closes. Elsewhere they are a tile.

## Answers

- What does this calculation assume, and what if I say otherwise?
- What does it say for another company, or another day?

## Not for

- a few numbers to push and watch (levers)
- which rows to see (filters)

## Use it well

- One row of the answer per setting: `id`, `label`, its `kind` (`number`, `choice`, `date`, `switch` or `text`) and `start`.
- **`category`** puts settings together under a name people know: "Dates", "Losses". Each is an entry of the panel's strip.
  Four to eight, with two to ten settings each. Without any the strip says "Settings".
- A number needs `min` and `max`. `scale: 100` with `unit: "%"` shows a share of 0.4 as 40, and still sets 0.4.
- **`common`** are the values people often take, as small buttons under a number: `[0.25, 0.4, 0.6]`.
- `text` is a few words to type, such as a name. `hint` is what stands there while it is empty.
- A choice needs `options`, each with an `id` and a `label`. The id is what the key is given. One with many is found by typing.
- A number or a date without a `start` is left to the key. Say in `hint` what that means: "newest", "measured".
- `sets` takes a setting's `id`: `{ "company": "company" }`. **A setting nobody touched is `null`**, so let the key use the same
  usual value as `start` then.
- `help` is where a word that needs a sentence gets one.
- `presets` are named sets to jump to: `{ "label": "Harsh", "values": { "loss": 0.75 } }`. What one leaves out goes back to its start.
- The address of the page holds what was chosen, so a link to it is a saved setup.

## What a setting does

`effect` names one figure of the page and the key that works it out. Under each setting a small line shows that figure across the
setting's values, and "No change" where it does nothing. A press on a point takes that value.

```json
"effect": { "label": "Harvest", "arc": "garden", "key": "harvest", "unit": "kg",
            "args": { "rain": "$rain", "lost": "$lost" } }
```

The key is asked with these `args` and with `try`: `{ "rain": [5, 12, 20], "lost": [0.1, 0.2] }`. It answers the figure at each,
all else as it stands: `{ "rain": [102, 123, 136], "lost": [139, 123] }`. `try` is a word of Python, so take it from `**more`. A
number is tried at its `common` values, or at five from `min` to `max`. Where the answer takes more than a second, only the setting
in hand is tried.

## In the panel

- Leave out the tile's `area` in a page with a `layout`: it takes no place among the cards. With an `area` it stays a tile there.
- The settings of what is above the tabs come first, else those of the open tab.
- What was changed stands beside the page's title, each with a way back, and so do Undo and Reset. The key S opens and closes it.
- A setup saved by name is there for everyone who opens this page.
- A press on a card, beside anything in it that does something, shows only the settings it asks with, and its width and order.
- "Cards" lists the page's cards, to hide them or put them in another order. A page without settings has that with
  `"arrange": true`.
