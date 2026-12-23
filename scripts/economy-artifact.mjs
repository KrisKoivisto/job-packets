// Makes the Job Economy Check page (the Claude artifact) from the same source the Jobs app uses.
//   node scripts/economy-artifact.mjs <out.html>
// economy/economy.css + markup.html + economy.js are the dashboard. The artifact version reads its data from the
// artifact's own database; the Jobs app version reads /api/economy (economy/app.js). One source, two homes.
import { readFileSync, writeFileSync } from "node:fs";
const out = process.argv[2];
if (!out) throw new Error("Pass the output path");
const at = p => readFileSync(new URL("../economy/" + p, import.meta.url), "utf8");
const html = `<title>Job Economy Check</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="claude:search" content="A daily job market dashboard for one job seeker. Charts and big numbers for US job openings, unemployment, hiring, layoffs and postings by category, Seattle-first and remote-first numbers, a Seattle versus US comparison, plain-English ELI5 lines, fractional rates, who is making money, how many people started building apps with AI, and a ZIG or ZAG call with a sweet-spot lane score. Every number says whether it is local or national and how reliable it is.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Manrope:wght@500;700;800&display=swap">
<style>
body{background:#0B0B0C;margin:0;padding-block:10px 36px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
@media (prefers-color-scheme:light){body{background:#F4F4F0}}
${at("economy.css")}
</style>
<div id="econ">${at("markup.html")}</div>
<script>
${at("economy.js")}
(function(){
var econ=window.Econ.mount(document.getElementById("econ")),S={},SER={},H=[],loaded=false;
var t=setTimeout(function(){if(!loaded)econ.msg('<div class="empty">The data store did not answer. Open this page again in a minute.</div>')},10000);
function go(){econ.update(S,SER,H)}
if(window.claude&&window.claude.use){window.claude.use("db").then(function(db){if(!db){econ.msg('<div class="empty">Sign in to Claude to see the data.</div>');return}
  db.collection("snap").onSnapshot(function(q){loaded=true;clearTimeout(t);q.docs.forEach(function(d){S[d.id]=d.data()});go()},function(){});
  db.collection("series").onSnapshot(function(q){q.docs.forEach(function(d){SER[d.id]=d.data()});go()},function(){});
  db.collection("history").orderBy("date","desc").limit(30).onSnapshot(function(q){H=q.docs.map(function(d){return d.data()});go()},function(){});
}).catch(function(){})}else{econ.msg('<div class="empty">Open this page inside Claude to load the data.</div>')}
})();
</script>
`;
writeFileSync(out, html);
console.log("wrote " + out + " (" + html.length + " bytes)");
