const fs=require('fs'),p=require('path');
const src=p.join(__dirname,'src'),out=p.join(__dirname,'../..');
const r=f=>fs.readFileSync(p.join(src,f),'utf8');
const js=['app1.js','app2.js','app3.js','app4.js','app5.js','app6.js'].map(r).join('\n');
const page=(pre)=>r('head.html')+'<style>\n'+r('style.css')+'</style>\n'+r('body.html')+pre+
 '<script>\n(function () {\n'+js+'\n})();\n</script>\n</body>\n</html>\n';
fs.writeFileSync(p.join(out,'index.html'),page(''));
console.log('built', (fs.statSync(p.join(out,'index.html')).size/1024).toFixed(1)+'KB');
