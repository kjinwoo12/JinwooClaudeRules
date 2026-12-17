---
name: "doc-fanout"
description: "Work that touches two or more documents or chapters (review, fix, rewrite, format conversion, deck per chapter, any per-document job in the education docs repo or elsewhere): one subagent per document, launched together in the background, never the thread doing them one by one. Use as soon as the ask covers more than one chapter, even when it doesn't say subagent."
---

# One subagent per document

The user wants per-document work run in parallel, not the thread working through chapters in a row (user 12/7 「문서 수정할 때 자꾸 서브 에이전트 안쓰고 하나씩 처리하니까 스킬로 만들어」, 「서브세션으로 해야지 뭐해」). This skill is the standing request for subagents that repo rules like 「서브에이전트는 사용자가 요청했을 때만」 wait for.

## When
- The job is the same kind of work on two or more documents (chapters, decks per chapter, format fixes per file).
- Not for: one document; editor captures (one editor, one figure at a time, memory 「캡처는 에디터 하나로 한 장씩」); a plain substitution across files (one script, then `git diff --stat`).

## Steps
1. Settle the shared part in the thread first: write one brief file in the repo's work folder (`temp/...`) with the steps, tools, the target (Drive folder, title pattern) and the user's request verbatim. If a format decision applies to every document, do the first document in the thread as the example and point the brief at it.
2. Launch one Agent per document in one message, all `run_in_background: true`. Each prompt: working directory, the one file it owns, the brief path, the files it may touch (its chapter, its own `temp/<job>/NN/`, its own spec and output names), commit only its own files, final reply in Korean with result id and fixes. Model: the thread's model for review or writing; `sonnet` only for purely mechanical jobs.
3. Use `start_session` instead only when the user asks for sessions in words; the auto-mode classifier refuses it otherwise. A refusal there means: launch subagents, never fall back to doing documents in the thread.
4. Gather: when each agent reports, check its commit and output (open the deck, run the check script) before counting it done. Rerun a failed or stopped document with a new agent that continues from what is on disk.
5. Report once at the end: links per document, fixes per document, what is left.

## Checks
`projects/sbs-education-docs/hooks/block-serial-chapter-edits.js` denies a second chapter file edited by the thread itself in one session.
