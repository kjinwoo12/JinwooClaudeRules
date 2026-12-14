---
name: "lecture-docs"
description: "Writing or revising lecture chapters for beginners (SBS education docs repo `docs/<course>/NN-*.md`, or any step-by-step programming course): concept order, depth of explanation, screenshots, 0-5 practice problems per chapter, no meta text. Use for any chapter rewrite, new chapter, course reorder, or review of teaching material, even when the ask only says 학습 자료/교육 자료 개선."
---

# Lecture chapters for beginners

Readers have almost no programming background and learn the chapters in order. Every rule below exists because a learner gets lost when it is broken (user feedback 12/1 on the C course).

## Concept order
- Never use a word, symbol, or code construct before the chapter that teaches it. Before writing, list what the chapter needs and check each item against the earlier chapters.
- When an example cannot avoid something not yet taught, say only what the learner needs now in one sentence and where it is taught: "`#include <stdio.h>`는 `printf`를 쓰기 위해 맨 위에 적는 줄입니다. 자세한 뜻은 Chapter 26에서 다룹니다."
- Put each topic where it is first needed, together with what it belongs to: escape characters with the first `printf` and the newline; format specifiers with the variables they print; type casting with integer division; `%s` with strings; strings right after characters, with the array syntax they need; logical operators with conditionals; `&` after variables, memory, and addresses are explained; type sizes (`sizeof`) right after the types themselves.
- Keep a chapter to what it can teach well. Advanced detail (memory addresses in an intro chapter) waits for its chapter.

## Depth
- Explain a concept fully: what it is, why it exists, how it behaves, one runnable example, the output, and what the output shows. Never a memo-level line that names a concept and moves on.
- Introduce one feature at a time with its own example: one example per operator, per format specifier, per statement form. Show the list first, then each item.
- Show surprising behavior instead of describing it: print the garbage value of an uninitialized variable, then fix it with initialization; print `7 / 2`, then fix it with a cast.
- When behavior depends on the implementation or the platform (signed right shift, type sizes), first show the defined case (`unsigned`) with a bit-by-bit picture, then explain what differs and why.
- Use pictures for structure: bit diagrams, memory boxes, call flow, tables. A Markdown table or a code-block diagram is fine when there is no image.
- Tie new ideas to what learners know (a math function `f(x)` for C functions; text = 문자/문자열).

## Tools and screenshots
- Every operation in a tool the course teaches (install, new project, add file, project settings, run) gets numbered steps with the exact menu path and a screenshot per step in `docs/<course>/img/` (`![설명](./img/NN-what.png)`). Reuse screenshots from the course's legacy slides when they exist.
- Everyday web services and apps the course does not teach (blogs, Notion, recorders, office apps, GitHub web settings once the Git course has covered GitHub): no click-by-click steps, no figures, no sign-up or login; one or two sentences with the menu name and the values that matter. Learners are capable adults; cut anything they already know or would find on the screen (user 12/14 「얘들이 지능장애가 아니잖아 쓸때없는거 다 빼」).
- A screenshot not captured yet goes in as `![what the figure shows]()` with an empty path, never an HTML comment that GitHub hides (user 12/8 「주석만 달지말고 ![어떤그림인지설명]() 이미지 달아놔」).
- Cover the errors and warnings the tool will actually show at that point (for example Visual Studio C4996 for `scanf`, C4700 for an uninitialized variable) with both the cause and every fix the learner may need (project setting and code).

## Practice problems
- Each chapter ends with 0-5 problems (user 12/3), numbered `### 1. 제목`, no difficulty headings, easiest first. Grammar chapters give input/output examples; concept-only chapters (intro, setup) use quiz-style problems (빈칸, OX, 순서 맞추기, 짧은 서술). With 0 problems, leave out `## 연습문제`. Chapters rewritten before 12/3 keep their 25 (15/7/3) or 10 (5/3/2) until rewritten again.
- Each problem has its answer right below in `<details><summary>정답</summary> ... </details>`, with code that uses only what the course has taught so far.

## Writing
- No meta text: no "이 장에서는 ~을 배웁니다", "앞에서 본 것처럼", "다음 장에서 자세히" (except the one-line forward pointer above), notes to the instructor, or remarks about the document itself.
- 합니다체, short sentences, terms in bold at first use with a one-line definition.
- Chapter skeleton: `# Chapter NN 제목`, `## 학습 목표`, `## 본문` with `### NN-1 ...` sections, `## 연습문제` (`### 1. ...`), then `---`, a nav line in README order (`[<< 이전 문서](./prev.md) / [다음 문서 >>](./next.md)`, `...` for a missing side), a blank line, and `[상위 문서로 돌아가기](./README.md)` (user 12/7; `.githooks/check-lecture.ps1` checks it).
- Every change to a chapter that has a Google Slides deck goes into that deck in the same task: the same fix, added step, or rewritten answer, edited in place with the Slides connector (user 12/8 「수정하면 그대로 구글 슬라이드에도 반영」). The deck id is in the course's deck list (education docs: `temp/pedagogy-audit/jobs.tsv`). Report each chapter's changed slides, or 「덱에 해당 내용 없음」 after searching the deck text.
- After writing, run the repo checks (strikethrough check and `.githooks/check-lecture.ps1` on the changed chapters) and fix every failure.
