// Example terminal handbook module (format reference).
// Format: id = module id (drills point to it with m), title, obj = objectives,
// intro, sections = [{h, body: HTML}], traps = exam traps (HTML).
window.TSTUDY = window.TSTUDY || [];
window.TSTUDY.push(

{id: 'nav', title: 'Moving around the file system', obj: ['012.3'],
intro: 'The few commands you use all the time to know where you are and to move around.',
sections: [
{h: 'Where am I?', body: `
<pre>$ pwd
/home/student</pre>
<p><code>pwd</code> prints the current directory. The prompt usually shows it too, with <code>~</code> standing for your home directory.</p>`},
{h: 'Moving', body: `
<table class="tbl"><tr><th>Command</th><th>Goes to</th></tr>
<tr><td><code>cd /etc</code></td><td>an absolute path</td></tr>
<tr><td><code>cd ..</code></td><td>the parent directory</td></tr>
<tr><td><code>cd</code> or <code>cd ~</code></td><td>your home directory</td></tr>
<tr><td><code>cd -</code></td><td>the previous directory (and prints it)</td></tr></table>`}
],
traps: [
'Names with spaces need quotes or a backslash: <code>cd "My Files"</code> or <code>cd My\\ Files</code>.',
'<code>ls -a</code> in an empty directory still prints two entries: <code>.</code> and <code>..</code>.'
]}

);
