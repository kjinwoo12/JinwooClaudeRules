---
name: "feature"
description: "Make or change something in the product: the 9-step feature flow (interview, spec, done criteria, build, result check) and splitting a plan into parallel parts"
---

# feature

Sections, in the order the work runs. A section keeps its old skill name, so a mention like (pc-worktree) or dev:ship (pr-review) means that section here.

- [feature-flow](#feature-flow): Any request to make or change something in the product (new feature, change to an existing one, or an asset put into the game such as sound or VFX): run the 9 steps in order, interview through result check, before any task skill
- [task-split](#task-split): A written plan has two or more independent implementation parts, before touching code: the thread writes the contract, up to 4 implementation subagents and 1 test subagent work in parallel on the same checkout, the thread gathers, tests once, opens one PR

## feature-flow

(user 11/27 「이 순서를 기능 수정에 적용하면 되지」, 「재발 방지해놔」)

Run these steps in order and say the step number in each report. A task skill (audio-gen, asset-sourcing, unity-work, ...) works inside steps 5 to 9 and never replaces 1 to 4: a request that names a task skill still starts at step 1.

1. Interview: first read the project's planning docs on the topic and the code the change touches; never ask what they answer. Ask only what changes what gets built, one question at a time, as an AskUserQuestion card with `metadata.source` `interview`; it may mark your pick (general.md A (Decide and do) exception). Then lay out two or three ways to build it with their trade-offs and take your pick.
2. Spec in prose, detailed like a spec deck (user 11/27 「상세 기획서 ppt 수준으로」): intent, goals and non-goals, the flow state by state, what the player sees and hears at each beat, every number in a table (an undecided one marked as your proposal), edge cases (interruption, failure, repeat), done criteria as checkable test and play-check items. Before step 4, a fresh subagent reads it as a builder who can't ask and lists the questions where a wrong guess matters; answer the minor ones yourself, bring the user only theirs. Game design content (combat, bosses, levels, growth, story, economy: what the game spec decides) goes in the project's planning-doc place. A system feature (menu, settings, options, tooling) keeps steps 2 to 5 in the thread: spec, mockup, checklist, and plan as messages, no Drive doc (user 11/27 「이건 굳이 구글 시트로 설계 안해도 되는디」; `hooks/check-spec-doc.js` asks before any new Google file).
3. Visual or detailed explanation: slides, mockups, or reference clips per screen, beat, or sound.
4. Detailed requirements: the spec's done criteria as a checklist. No approval or go-ahead card (「이대로 만들까요」, 「기획 승인」), not even tagged `interview`: you have a pick, so build on and put the spec, the checklist, and your picks in the result report (PR: 「기획 확인 필요」). Only a design value the user hasn't set and you have no pick for goes on a card, asked as that value (user 12/18 「만들라니까 질문을 하고 있네」, 12/22 「추천 띄울거면 그냥 쭉 그걸로 알아서 만들라는 지침 스킬 훅은 어디감」; `hooks/check-question.js`). Steps 5 to 9 run without asking (no plan approval; the plan link goes in a report), stopping only for a decision card that general.md A (Decide and do) allows (user 11/30 「완료 기준 승인하면 구현 계획부터 결과 확인까지는 오토로 해 왜 자꾸 물어」).
5. Structure design: a plan in the spec's place listing the files to create or change and, per task, its interfaces (exact names and signatures) and its tests (names and the spec values they assert); signatures and assertions, not code bodies. Check every done criterion maps to a task and names match across tasks. Then task-split's check.
6. Test code first, 7. build from the tests: run each new test and watch it fail for the expected reason, then write the least code that passes. Each test names the production break it catches, uses literal expected values, and asserts real behavior, not a mock. How something looks or sounds: the play check is its test; the logic behind it still gets a test first.
8. Run tests: unity-work related tests.
9. Check the result: play-check, then every item from step 4 one by one, each with evidence from this turn (command output, capture); a subagent's work by its diff, not its report.

A small change (typo, one value, a rename) gets a spec of a few lines and says so. A feature PR body carries a 「기획서」 section with the spec link, 「작은 수정: <reason>」, or for a thread spec 「스레드 기획: <one-line summary>」; `hooks/check-github-text.js` denies a PR without it.

## task-split

The thread splits one task, workers build the parts in parallel, the thread puts them together. One task still ends in one PR; work for several PRs goes to issue-split. Unity rules: unity-work.

### When
Check once, right after the plan is written (feature-flow step 5) and before any code. Split only when two or more implementation parts each pass all four:
- Independent: no part needs another part's result to start.
- Own files: no file is edited by two parts. Give each part a folder or module where the folders divide cleanly, else a file list.
- Contract settled: everything where parts meet (interfaces, names, signatures, SO fields, cue definitions) can be written down before work starts.
- Real work: a part of a few lines costs more to hand over than to do.

Fewer than two pass: no split. A part that fails stays with the thread.

Where to cut:
- By feature first (three boss patterns: three parts).
- Never one feature by layer (model, view, controller): the parts guess each other's interfaces.
- One exception: logic and visual of one feature (unity-work Structure) may be two parts when the cue definitions are the whole contract. The visual needs anything else from the logic (an injected reference, a prefab link), or the logic waits for a visual to finish: don't split.

More than 4 implementation parts: too big for one PR. Don't split here; issue-split.

Never split:
- Work tuned by repeated Play checks (workers can't run Unity).
- Work whose open design values block the contract.
- Read-only investigation: one read-only subagent, no split.

### The thread keeps
No worker edits these; the thread does them itself:
- The contract files.
- Shared wiring: DI scope registration, registries, factories, asmdef, project settings, tag settings. Parts built in parallel all end in one of these, so a worker edit collides or nobody registers.
- Anything the editor creates or owns: scenes, prefabs, SO assets, `.meta`.
- PlayMode tests: they depend on scene wiring and frame timing a worker can't see.

### Steps
1. Explore. Broad exploration belongs to planning. Here only what the plan left out (references, file boundaries), by a read-only subagent so the thread's context stays small. Workers read their own files themselves; never pass them an exploration summary.
2. Contract. Write it into the repo before launch:
   - Interfaces and shared types.
   - A stub of every class a test will construct: file path, constructor, public signatures, bodies throwing `NotImplementedException`. Without it the test worker's code can't compile against the implementation.
   - SO fields (missing design values: unity-work).
   - Cue definitions, each with: tag name, registered; one-shot or a Start/End pair; meaning, type, unit, and coordinate space of each value; how instances are told apart when several of one tag are live.
3. Baseline. Save `git status --porcelain` before launch: the folder may already hold changes that are not a worker's (unity-editor-noise).
4. Launch every worker in one message so they run in parallel: one implementation worker per part (2 to 4) and one test worker. Fresh subagents, never forks: a fork carries the whole plan, which the test worker must not see.
5. Gather.
   - `git status --porcelain` against the baseline. Every changed path must sit in exactly one worker's scope and in that worker's report; revert anything else (tracked: `git checkout -- <path>`; new: delete).
   - Read each worker's diff against the contract. Make the out-of-scope changes workers reported, if they are right.
   - Do the thread's own files: wiring, assets, scenes, PlayMode tests.
   - Unity repo: refresh the project once, check every new file and folder has a `.meta`, compile.
   - Run the tests once per platform (unity-work Checks and tests). On a failure decide against the contract which side is wrong, implementation or test, and fix that side; re-run.
   - A small error (compile, signature): fix it yourself. A part broken in structure: revert that part's files and relaunch that one worker.
6. Normal flow from here: deslop, commit, pr-review, one PR (github-pr). The plan's per-task commits become this one point; workers' temporary design values go in the PR's open-design-values section.

### Worker brief
A worker knows nothing of the conversation; the brief is all it has. Every brief holds:
- Goal of the part and its done criteria: the plan's tasks for this part, copied in.
- Scope: the folders or files it may create or edit, nothing else.
- The contract files to read.
- Rule files to read first, by path: ponytail, kent-beck-style, and unity-work in a Unity repo.
- Limits:
  - No moving, renaming, or deleting an existing file: a moved script loses its `.meta` GUID and breaks scene and prefab references.
  - No change to a contract signature.
  - No git commit, checkout, switch, or branch.
  - No Unity launch or MCP call: one editor instance per project, and the thread runs it.
- A change needed outside the scope or to the contract: don't make it, report it.
- Return: files created and edited, how each done criterion is met (file and line), design values left temporary, out-of-scope changes needed.

Test worker, on top of that:
- Gets only the contract and the done criteria, never the implementation briefs or the plan: its tests check the requirement, not mirror the implementation.
- Writes EditMode tests only, in the test folder: rule checks and raised cues.
