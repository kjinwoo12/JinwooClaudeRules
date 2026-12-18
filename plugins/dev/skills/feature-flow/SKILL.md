---
name: "feature-flow"
description: "Any request to make or change something in the product (new feature, change to an existing one, or an asset put into the game such as sound or VFX): run the 9 steps in order, interview through result check, before any task skill"
---

# Feature flow

(user 11/27 「이 순서를 기능 수정에 적용하면 되지」, 「재발 방지해놔」)

Run these steps in order and say the step number in each report. A task skill (audio-gen, asset-sourcing, unity-work, ...) works inside steps 5 to 9 and never replaces 1 to 4: a request that names a task skill still starts at step 1.

1. Interview: first read the project's planning docs on the topic and the code the change touches; never ask what they answer. Ask only what changes what gets built, one question at a time, as an AskUserQuestion card with `metadata.source` `interview`; it may mark your pick (general.md 「Self-check」 exception). Then lay out two or three ways to build it with their trade-offs and take your pick.
2. Spec in prose, detailed like a spec deck (user 11/27 「상세 기획서 ppt 수준으로」): intent, goals and non-goals, the flow state by state, what the player sees and hears at each beat, every number in a table (an undecided one marked as your proposal), edge cases (interruption, failure, repeat), done criteria as checkable test and play-check items. Before step 4, a fresh subagent reads it as a builder who can't ask and lists the questions where a wrong guess matters; answer the minor ones yourself, bring the user only theirs. Game design content (combat, bosses, levels, growth, story, economy: what the game spec decides) goes in the project's planning-doc place. A system feature (menu, settings, options, tooling) keeps steps 2 to 5 in the thread: spec, mockup, checklist, and plan as messages, approval on a decision card, no Drive doc (user 11/27 「이건 굳이 구글 시트로 설계 안해도 되는디」; `hooks/check-spec-doc.js` asks before any new Google file).
3. Visual or detailed explanation: slides, mockups, or reference clips per screen, beat, or sound.
4. Detailed requirements: the spec's done criteria as a checklist; the user approves the spec here, except a system feature whose scope the request and interview answers settle: no approval card, build on and put the spec and checklist in the result report (user 12/18 「만들라니까 질문을 하고 있네」; `hooks/check-question.js`). This is the last approval: steps 5 to 9 run without asking (no plan approval; the plan link goes in a report), stopping only for a decision card that general.md 「Self-check」 allows (user 11/30 「완료 기준 승인하면 구현 계획부터 결과 확인까지는 오토로 해 왜 자꾸 물어」).
5. Structure design: a plan in the spec's place listing the files to create or change and, per task, its interfaces (exact names and signatures) and its tests (names and the spec values they assert); signatures and assertions, not code bodies. Check every done criterion maps to a task and names match across tasks. Then task-split's check.
6. Test code first, 7. build from the tests: run each new test and watch it fail for the expected reason, then write the least code that passes. Each test names the production break it catches, uses literal expected values, and asserts real behavior, not a mock. How something looks or sounds: the play check is its test; the logic behind it still gets a test first.
8. Run tests: unity-work related tests.
9. Check the result: play-check, then every item from step 4 one by one, each with evidence from this turn (command output, capture); a subagent's work by its diff, not its report.

A small change (typo, one value, a rename) gets a spec of a few lines and says so. A feature PR body carries a 「기획서」 section with the spec link, 「작은 수정: <reason>」, or for a thread spec 「스레드 기획: <one-line summary>」; `hooks/check-github-text.js` denies a PR without it.
