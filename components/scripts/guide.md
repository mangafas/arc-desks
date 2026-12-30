# Scripts

## Answers

- How do I fetch or work out something that no key here has?
- Which scripts wait for a person, and which are approved?

## Not for

- Rows a sqlite key already has: it takes a query of your own as `source`
- Arranging answers on a page (builder)

## Use it well

A script is a small Python program that becomes a key. An agent writes it. A person who is an admin reads it on
`/-/kit.scripts/example?app=arc.roam.world` and approves it. Nothing of it runs before that, and no key or page can approve it.

1. Look first: `ask home find {"query":"rain"}`. A key that is already there needs nobody's approval.
2. Write one function. The last one in the file is called, with the args it names.

   ```python
   import json
   import urllib.request


   def rainByMonth(town, months=12):
       with urllib.request.urlopen(f"https://example.org/rain/{town}", timeout=20) as answer:
           rows = json.load(answer)
       return [{"id": r["month"], "month": r["month"], "mm": r["mm"]} for r in rows[-months:]]
   ```

3. Put it forward: `ask kit proposeScript {"name":"rainByMonth","meaning":"Rain per month in mm, for {town, months?}","source":"…","args":{"town":"Leith"}}`.
   `args` is an example. It is run with that once when it is approved.
4. Tell the person it waits on the review page, what it reads and where it connects. Then stop: you are told what they decide.
5. Once approved, `ask scripts rainByMonth {"town":"Leith"}` and check the answer. In a tile it is
   `"ask": {"arc":"scripts","key":"rainByMonth","args":{"town":"$town"}}`.

- Answer in the shape the component takes: see `kit.data kitGuide`. Leave what is missing `null`, never invented.
- It has two minutes. Python's standard library is there, and the packages in the world's `requirements.txt`. No others.
- It runs in the world's folder, so a file there opens by its name. Read what it needs and write nothing.
- It can ask other keys with `ask(arc, key, args)`.
- Never write a password or an API key in it: everyone on the board can read it.
- To change one, put it forward again under the same name. The approved version runs until the new one is approved.
- `ask kit scripts` lists them. `ask kit scripts {"name":"rainByMonth"}` has the code.
