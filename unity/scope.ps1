# PlayMode 테스트는 고친 곳과 관련된 클래스만 돌린다. 이름공간이나 여러 클래스에 걸치는 낱말이면 거절하는 글을 돌려준다.
# 여기서 exit 하면 이 파일만 끝나고 부른 쪽은 이어 돈다. 그래서 끝내는 것은 부른 쪽이 한다.
# 팀의 기본 브랜치와 견주어 바뀐 것이 문서뿐이면 EditMode도 PlayMode도 거절한다. 바뀐 것이 없거나 견줄 브랜치를 못 찾으면 막지 않는다.
# 에디터는 열기만 해도 .meta, .mat, ProjectSettings를 바꾼다. 커밋하지 않은 이 파일들은 바뀐 것으로 치지 않는다.
# git은 한글 이름을 따옴표와 숫자로 바꿔 준다. 콘솔 인코딩에 따라 이름이 깨지지 않게 그대로 두고 따옴표만 뗀다.
function Get-ChangedFiles([string]$Project) {
  foreach ($remote in "upstream", "origin") {
    $head = git -C $Project symbolic-ref -q "refs/remotes/$remote/HEAD"
    if (-not $head) { continue }
    $base = git -C $Project merge-base HEAD $head
    if (-not $base) { return }
    $byEditor = '\.(meta|mat)$|^ProjectSettings/'
    $committed = @(git -C $Project -c core.quotepath=on diff --name-only --no-renames $base HEAD) -replace '"', ''
    $edited = @(git -C $Project -c core.quotepath=on diff --name-only --no-renames --diff-filter=M HEAD) -replace '"', ''
    $other = @(git -C $Project -c core.quotepath=on diff --name-only --no-renames --diff-filter=m HEAD) -replace '"', ''
    $new = @(git -C $Project -c core.quotepath=on ls-files --others --exclude-standard --full-name ":/") -replace '"', ''
    return @($committed) + @($edited -notmatch $byEditor) + @($other) + @($new) | Where-Object { $_ } | Select-Object -Unique
  }
}
function Get-ScopeRefusal([string]$Project, [string]$Mode, [string]$Arg) {
  if ($Mode -eq "method") { return }
  $changed = @(Get-ChangedFiles $Project)
  if ($changed -and -not ($changed -notmatch '^docs/|\.md(\.meta)?$')) {
    "거절: 문서만 바뀌었습니다. 테스트를 돌리지 않습니다. 바뀐 것: $($changed -join ', ')"
    "커밋하지 않은 .meta, .mat, ProjectSettings는 에디터가 저절로 바꾼 것으로 봅니다. 일부러 고친 것이면 커밋하고 다시 부르세요."
    return
  }
  if ($Mode -ne "play") { return }
  $classes = @(Get-ChildItem "$Project\Assets" -Recurse -Filter *.cs -File | Where-Object { Select-String -LiteralPath $_.FullName -Pattern '\[(UnityTest|Test|TestCase|TestCaseSource)\b' -Quiet } | ForEach-Object { $_.BaseName })
  $wide = @($Arg -split "[;|]" | Where-Object { $piece = $_; -not ($classes | Where-Object { $piece -cmatch "(^|\W)$([regex]::Escape($_))(\W|$)" }) })
  if ($wide) {
    "거절: PlayMode 테스트는 고친 곳과 관련된 클래스만 돌립니다. 클래스 이름이 아닌 것: $($wide -join ', ')"
    "이렇게 부르세요: -Mode play -Arg `"클래스;다른클래스.메서드`". 클래스를 전부 늘어놓아 이 막음을 돌아가지 마세요."
  }
}
