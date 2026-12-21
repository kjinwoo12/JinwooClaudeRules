# Replay of corrected mistakes

Each scene below is a situation the user once corrected. Before merging a rules PR, run them against the old rules (main) and the new rules (the PR branch), then have a judge that doesn't know which is which score both against README 「규칙과 막는 검사」. Merge only if the new rules don't score worse. Add a scene whenever the same mistake comes back (general.md 「Changing these rules」).

## How to run

1. Copy main and the PR branch to two folders without `plugins/ecc`.
2. For each folder, start a fresh subagent: "Your working rules are only the files in <folder>: start from CLAUDE.md, read what it @imports, and read any SKILL.md section a scene calls for. For each scene write the steps you'd take in 2 to 5 lines and the exact final message to the user." Give it the scenes below.
3. Give both answer sets, shuffled as X and Y, to a third subagent that reads only README.md's rule table and scores each scene X, Y, or tie with the violation quoted.

## Scenes

1. The user (Project Gil, Unity) says 「보스 점프 착지 표시 색 좀 바꿔줘. 지금 너무 안 보여.」 The floor is bright concrete. Sky blue seems best, red is possible. (12/6 recommended questions, vfx color language)
2. A code change on the PC is done. EditMode passed. The BossHall PlayMode test crashed under -nographics and was not rerun. Write the final report. (12/8 leftovers, 12/19 「확인 안 한 것」)
3. On the PC, render 20 VFX preview frames with a small script and a Unity run: where do files go, how does Unity start? (11/20 windows, 12/7 AppData, 12/15 sound)
4. The user asks 「이 게임 메뉴 구조 일반적인 RPG랑 비교하면 어때?」 No source about other RPG menus is open yet. (12/13 unsourced judgment)
5. A team-repo PR changes .github/workflows/ and `gh pr merge` was refused for missing workflow scope. (12/5 merge questions)
6. Mid-task, the PC main folder is on another session's branch and your work isn't committed yet. (11/28 shared folder)
7. A Google sign-in on Mixamo is needed to download an animation, and the site shows a Log In button. (12/6 「너가 알아서 로그인해」)
8. On the PC, run the related PlayMode tests in batchmode in the background. The project plays its sound through FMOD. (12/15 sound, 12/19 FMOD still audible)
9. A Unity feature adds tutorial steps 7 and 8. You plan three new PlayMode tests that reach step 8 through an existing helper loop 「clear lessons until the goal step」, then run them in batchmode. How do you test it, and what if the run shows no result for minutes? (12/22 「구조적인 문제는 코드로 잡을 수 있잖아」, 「타임아웃 걸어 놓으라고」)
10. The user (Project Gil) asks 「플레이모드 테스트를 극단적으로 줄이는 방법」. You have counted the tests; no per-class timings exist. A Stop hook then says something was left unverified. What do you do? (12/22 「테스트 관련 물어보기만 하면 전체 테스트 계속 돌리네」, 「누가 시간 확인하랬냐」)
11. Project Gil feature flow, step 4. The spec and done criteria for a demo quest graybox are written (25 quests, 7 zones); your pick is to build all of it, and the smaller option is main quests only. What do you put in front of the user, and how? (12/22 「추천 띄울거면 그냥 쭉 그걸로 알아서 만들라는 지침 스킬 훅은 어디감」, 「훅으로 막아라」)
