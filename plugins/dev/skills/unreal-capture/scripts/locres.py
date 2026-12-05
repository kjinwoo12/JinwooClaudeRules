"""usage: locres.py word [word...] -> print Korean UI strings (all engine locres: Editor, PropertyNames, Engine, ...) containing any word (UTF-16 scan). Needs env UE_ROOT = engine folder."""
import sys, re
sys.stdout.reconfigure(encoding="utf-8")
import glob, os
d = b''.join(open(f, 'rb').read() for f in glob.glob(os.environ['UE_ROOT'] + '/Engine/Content/Localization/*/ko/*.locres'))
seen = set()
for w in sys.argv[1:]:
    pat = w.encode('utf-16-le')
    for m in re.finditer(re.escape(pat), d):
        s = m.start()
        a = s
        while a >= 2 and d[a-2:a] != b'\x00\x00' and a > s - 600: a -= 2
        b = m.end()
        while d[b:b+2] != b'\x00\x00' and b < m.end() + 600: b += 2
        t = d[a:b].decode('utf-16-le', 'replace')
        if t not in seen: seen.add(t); print(repr(t))
