---
name: drawalong-jam
description: Draw and update diagrams on the DrawAlong-Jam whiteboards in VS Code, and answer questions about diagram elements by their IDs (like [B3]). Use when explaining code or a design with a diagram, when the user asks for a diagram, or when the user refers to an element ID such as [B3].
---

# DrawAlong-Jam — diagrams you and the user point at together

The DrawAlong-Jam extension shows whiteboards in the VS Code side bar.
You draw diagrams on the boards; the user points at parts of a diagram
by short IDs like `[B3]` (board letter + number) and asks about them.
Putting a diagram between you and the user makes explanations and
instructions faster than words alone.

## When to draw

- When you explain code or a design, add a diagram next to your words
  when a picture would help. You may create a new board without being
  asked.
- Update only the board the user named, or the board you are already
  discussing. Never overwrite other boards.
- Never delete a board. Deleting and renaming boards is the user's job.

## Diagram kinds

Six kinds are supported. Pick the one that fits the talk:

| diagramType | Mermaid starts with | Elements are |
|---|---|---|
| `class` | `classDiagram` | classes |
| `sequence` | `sequenceDiagram` | participants |
| `state` | `stateDiagram-v2` | states |
| `er` | `erDiagram` | entities (tables) |
| `flowchart` | `flowchart TD` | nodes |
| `architecture` | `architecture-beta` | services (and groups) |

For a whole-project overview, prefer `architecture`: groups for
the big parts, services inside them, edges between services. It
reads as a component diagram.

### Flowchart shapes

Do not draw every flowchart node as a plain rectangle. Use Mermaid
node shapes so the kind of step is visible at a glance:

| Step kind | Mermaid | Shape |
|---|---|---|
| Start / end | `A(["開始"])` | stadium |
| Process | `A["処理"]` | rectangle |
| Decision / branch | `A{"条件?"}` | rhombus |
| Loop preparation | `A{{"各サイズでループ"}}` | hexagon |
| Subroutine call | `A[["関数を呼ぶ"]]` | double-bordered rectangle |
| Input / output | `A[/"読み込む"/]` | parallelogram |
| Exception / error exit | `A(["失敗で終了"])` | stadium, labelled as the exit it is |

Label decision edges with the condition outcome (`-->|はい|`,
`-->|例外|`), so loops and exception paths read as paths, not just
lines.

## How to draw or update a board

Boards live in `.drawalong/` at the workspace root. You do not write
board files directly. Write a request file, and the extension assigns
the board letter and element IDs, checks the request, and answers with
a result file. This keeps IDs unique and stable.

1. Write `.drawalong/requests/<any-name>.json`. The folder is created
   lazily, so create `.drawalong/requests/` first if it does not
   exist yet:

   ```json
   {
     "action": "create",
     "title": "Order flow",
     "description": "How an order moves through the system.",
     "diagramType": "class",
     "mermaid": "classDiagram\n  class User\n  class Order\n  User --> Order",
     "elements": [
       { "nodeId": "User", "name": "User" },
       { "nodeId": "Order", "name": "Order" }
     ]
   }
   ```

2. Wait a moment, then read `.drawalong/requests/<any-name>.result.json`.
   It tells you the board letter and the ID of every element:

   ```json
   {
     "ok": true,
     "board": "B",
     "elements": [
       { "id": "[B1]", "nodeId": "User", "name": "User" },
       { "id": "[B2]", "nodeId": "Order", "name": "Order" }
     ],
     "warnings": []
   }
   ```

3. If `ok` is false, fix the request and write it again. If there are
   warnings, read them: they mean an ID or a node name did not match.
   Fix the cause instead of ignoring them.
4. In your reply, refer to elements by ID, for example: "[B2] is where
   the order is priced." The user sees the same IDs on the diagram.

If no result file appears after a few seconds, the extension may not
be running. Tell the user to open the DrawAlong panel, then check
again. Do not invent IDs yourself.

## Updating a board

Use `"action": "update"` and name the board letter:

```json
{
  "action": "update",
  "board": "B",
  "title": "Order flow",
  "description": "How an order moves through the system.",
  "diagramType": "class",
  "mermaid": "classDiagram\n  class User\n  class Order\n  class Payment\n  User --> Order\n  Order --> Payment",
  "elements": [
    { "nodeId": "User", "name": "User", "keepId": "[B1]" },
    { "nodeId": "Order", "name": "Order", "keepId": "[B2]" },
    { "nodeId": "Payment", "name": "Payment" }
  ],
  "correspondence": [
    { "from": "[B2]", "to": "[B2]", "kind": "same" }
  ]
}
```

Rules for updates:

- An element that stays keeps its ID. If its `nodeId` is unchanged,
  the extension recognises it and keeps the ID even without
  `keepId` — renaming its label or rewiring its connections does
  not break the ID. Pass `keepId` when the `nodeId` itself changes
  but the element is the same one; only you know that, so this
  declaration is yours to make.
- A new element has a `nodeId` the board has never seen and no
  `keepId`; the extension gives it the next number in sequence.
  Numbers are never reused on a board, so an old ID in the
  conversation can never silently point at something else.
- When an element splits, merges, or is renamed, say so in
  `correspondence` (`kind`: `same`, `split`, `merge`, `rename`), so
  "what happened to [B2]?" has a clear answer.
- The previous version is kept in the board's history; the user can go
  back from the panel.

## Reading the boards

To see what boards exist, read `.drawalong/ledger.json` (board
letters, in creation order), then the board files it names under
`.drawalong/boards/`. Each board file holds the title, description,
Mermaid source, and the element list with IDs.

When the user asks about an ID such as `[B3]`, find that element in
the board file, then explain that part in more detail. If a closer
look would help, draw it on a new board and say which board it is.

## Writing titles and descriptions

You write the board title and description. Keep them short and plain:
the title names the topic, the description says in one or two sentences
what the diagram shows. The user can fix them from the panel.

## Language

Always respond in the language the user is using. Write board titles
and descriptions in that language too.
