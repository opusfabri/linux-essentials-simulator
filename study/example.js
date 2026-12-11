// Example study notes (format reference). Add one file per topic, e.g. s012.js,
// and list it in index.html.
// Format: key = objective id; intro = overview; sections = [{h: heading, body: HTML}];
// remember = key facts and exam traps (HTML).
window.STUDY = window.STUDY || {};
Object.assign(window.STUDY, {

'012.3': {
intro: 'How the file system tree is organized and the difference between absolute and relative paths.',
sections: [
{h: 'One tree, starting at /', body: `
<p>Linux has a single directory tree. Its top is the <b>root directory</b>, written <code>/</code>. Disks and USB drives do not get letters: they are attached (mounted) somewhere inside the tree.</p>`},
{h: 'Absolute and relative paths', body: `
<ul>
<li>An <b>absolute</b> path starts with <code>/</code> and means the same thing from anywhere: <code>/etc/hostname</code>.</li>
<li>A <b>relative</b> path starts from the current directory: <code>docs/notes.txt</code>.</li>
<li><code>.</code> is the current directory, <code>..</code> is its parent and <code>~</code> is your home directory.</li>
</ul>
<pre>$ cd /usr/share/doc
$ cd ../..
$ pwd
/usr</pre>`}
],
remember: [
'A path that starts with <code>/</code> is absolute; every other path is relative.',
'<code>cd</code> with no argument goes to your home directory; <code>cd -</code> goes back to the previous one.'
]
}

});
