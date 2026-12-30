Wakes an agent that says whether this arc's `repoGuide` changed since the last wake, and returns its conclusion. Args are the event that woke it, any JSON object, or none.

It runs in the background: asking returns a job id at once, collect the conclusion with `arc_wait`. Each ask starts a real model in a new conversation and can take minutes.

- The conclusion is at most 120 words and ends with `Rests on:` and the receipt ids of the asks this wake made. Ask any of them for `receipt` to see what the wake read.
- The conclusion is kept as `value` on this ask's own receipt. That receipt is the only memory between wakes: the next wake finds it with `find {about: arc}` and compares the guide its run read with the guide now.
- What a conclusion rests on: `find {view: "arc", id: <wake receipt>}` gives `restsOn`, the receipts the run made, and checks the citations: `citedNotMade` (ids the conclusion names that the run didn't make) and `madeNotCited`. A mismatch is evidence; the wake still stands. By hand: the receipt's run is the session linked `during` it, and that session's `asked` lists the receipts.
- The first wake has nothing to compare with and says so. So does a wake when the last one is further back than the newest 100 receipts about the arc.
- An event is told to the agent as data. It can't change the task. During a wake, variants are off and no other wake can start.

Anything that can ask can wake it: a timer, a local service or another agent. `docs/wake/waking.md` shows how.
