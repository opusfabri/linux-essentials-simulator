/* Example terminal drills (format reference).
 * id, m = handbook module, l = level 1..3, t = cmd | out | fix | ans,
 * q = task, ctx = transcript shown before the prompt, cmd = command shown at the
 * prompt (out drills), a = accepted answers or expected output, h = hint,
 * e = explanation, res = output printed after a correct cmd. */
window.TDRILL = (window.TDRILL || []).concat([
{"id": "nav-ex-1", "m": "nav", "l": 1, "t": "cmd",
 "q": "Go back to the directory you were in before the last cd.",
 "a": ["cd -"],
 "e": "cd - switches to the previous directory (kept in $OLDPWD) and prints its path."},
{"id": "nav-ex-2", "m": "nav", "l": 2, "t": "out",
 "q": "Type exactly what pwd prints.",
 "ctx": "$ cd /usr/share/doc", "cmd": "cd ../..\n$ pwd",
 "a": ["/usr"],
 "e": "Each .. goes up one level: /usr/share/doc -> /usr/share -> /usr."},
{"id": "nav-ex-3", "m": "nav", "l": 2, "t": "fix",
 "q": "This line should list the directory My Files. Type the corrected line.",
 "ctx": "$ ls My Files\nls: cannot access 'My': No such file or directory\nls: cannot access 'Files': No such file or directory",
 "a": ["ls \"My Files\""],
 "e": "Without quotes the shell splits the name at the space and ls receives two arguments."},
{"id": "nav-ex-4", "m": "nav", "l": 1, "t": "ans",
 "q": "How many lines does ls -a print in an empty directory? (Type only the number.)",
 "a": ["2"],
 "e": "Every directory contains . (itself) and .. (its parent)."}
]);
