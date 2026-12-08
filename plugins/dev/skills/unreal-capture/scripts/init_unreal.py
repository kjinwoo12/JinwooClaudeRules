# Copy to <Project>/Content/Python/init_unreal.py. The editor runs it at startup.
# Polls <Project>/cmd/*.py every Slate tick, execs each one, writes its stdout/errors to <name>.out (read by ue.ps1).
import glob, io, os, traceback, contextlib
import unreal

CMD = os.path.join(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()), 'cmd')
os.makedirs(CMD, exist_ok=True)


def _tick(dt):
    for path in sorted(glob.glob(os.path.join(CMD, '*.py'))):
        code = open(path, encoding='utf-8').read()
        os.remove(path)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            try:
                exec(code, {'__name__': '__main__'})
            except Exception:
                traceback.print_exc(file=buf)
        out = path[:-3] + '.out'
        open(out + '.tmp', 'w', encoding='utf-8').write(buf.getvalue())
        os.replace(out + '.tmp', out)


# A -game process (e.g. a separate-process PIE window) must not take the editor's commands.
if ' -game' not in ' ' + unreal.SystemLibrary.get_command_line().lower():
    unreal.register_slate_post_tick_callback(_tick)
