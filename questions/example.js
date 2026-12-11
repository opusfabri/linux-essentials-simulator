// Example question bank (format reference). Add one file per topic, e.g. q012.js,
// and list it in index.html.
// Fields: o = objective, t = type (s = single choice, m = multiple choice,
// f = fill in the blank), q = question, code = optional block,
// a = options (the correct ones are given by c; extra options become a pool of
// distractors), c = index, array of indexes (m) or accepted answers (f),
// e = explanation.
window.QB = window.QB || [];
window.QB.push(

{o:"012.1", t:"s", q:"Which command prints the absolute path of the current working directory?",
 a:["pwd","cd","whoami","dirname .","ls -d","echo ~"], c:0,
 e:"pwd (print working directory) prints the full path of the directory the shell is in."},

{o:"012.1", t:"m", q:"Which of the following lines assign the value 1 to the variable n in Bash? (Choose TWO.)",
 a:["n=1","n='1'","n = 1","$n=1","n := 1","set n 1"], c:[0,1],
 e:"An assignment has no spaces around = and no $ before the name. Quoting the value is allowed."},

{o:"012.1", t:"f", q:"Which option makes ls also show hidden files, whose names start with a dot? (Specify ONLY the option.)",
 c:["-a","--all","-A","--almost-all"],
 e:"-a shows every entry, including . and ..; -A shows hidden files but leaves out . and .."},

{o:"012.3", t:"s", q:"The current directory is /var/log. Which directory does cd ../lib lead to?",
 a:["/var/lib","/lib","/var/log/lib","/usr/lib","/log/lib","~/lib"], c:0,
 e:".. is the parent of /var/log, which is /var; then lib is entered inside it."}

);
