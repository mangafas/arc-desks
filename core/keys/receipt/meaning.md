One row with the ask, its full JSON `args` and `value`, and fingerprints. Takes no args.

`source`, `input` and `output` are SHA-256 fingerprints of the key's source, the arc id with its args, and the rendered answer. `bytes` measures the rendered answer.

- When `kept` is false, `args` and `value` are both null because the original content was not kept.
- When `kept` is true, even failed and refused asks keep their args. Those asks have null `output` and `value`. An empty answer has an output fingerprint and keeps its original value, including `""`, `[]` or JSON null.

`arc` is the arc asked, or a list when one ask was of several.

To replay, ask `arc` for `key` with `args`. If `variant` is set, ask that variant for `source` and pass it too. Compare `output` to check whether the rendered answer changed.

Reading this row leaves a receipt that holds a full copy of the row.
