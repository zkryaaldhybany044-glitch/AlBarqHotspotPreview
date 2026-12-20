"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const source=fs.readFileSync(path.join(root,"index.html"),"utf8");
const bundled=fs.readFileSync(path.join(root,"www","index.html"),"utf8");
assert.equal(bundled,source,"www/index.html must match index.html");
assert.match(source,/<html\s+lang="ar"\s+dir="rtl">/i,"The app must remain Arabic RTL");
const ids=new Set(Array.from(source.matchAll(/\bid="([^"]+)"/g),m=>m[1]));
["logoUpload","bgUpload","template","fontFamily","saveStatus","paper","cardW","cardH","exportBtn","sheet"].forEach(id=>assert.ok(ids.has(id),"Missing UI element: "+id));
const scripts=Array.from(source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)).filter(m=>!/\bsrc\s*=/i.test(m[1])&&m[2].trim());
assert.equal(scripts.length,1,"Expected one inline application script");
new vm.Script(scripts[0][2],{filename:"index.html:inline-script"});
const requiredAssets=[
"assets/vendor/xlsx.full.min.js",
"assets/vendor/jspdf.umd.min.js",
"assets/vendor/html2canvas.min.js",
"assets/vendor/LICENSE-SheetJS.txt",
"assets/vendor/LICENSE-jsPDF.txt",
"assets/vendor/LICENSE-html2canvas.txt",
"assets/fonts/NotoSansArabic[wdth,wght].ttf",
"assets/fonts/NotoNaskhArabic[wght].ttf",
"assets/fonts/OFL.txt"
];
for(const asset of requiredAssets){
 const sourcePath=path.join(root,asset);
 const copiedPath=path.join(root,"www",asset);
 assert.ok(fs.existsSync(sourcePath),"Missing bundled asset: "+asset);
 assert.ok(fs.existsSync(copiedPath),"copy:web did not copy asset into www/: "+asset);
 assert.deepEqual(fs.readFileSync(copiedPath),fs.readFileSync(sourcePath),"www asset differs from source: "+asset);
}
for(const library of ["assets/vendor/xlsx.full.min.js","assets/vendor/jspdf.umd.min.js","assets/vendor/html2canvas.min.js"]){
 new vm.Script(fs.readFileSync(path.join(root,library),"utf8"),{filename:library});
}
assert.doesNotMatch(source,/https:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com)/i,"Runtime libraries and fonts must not require a CDN");
assert.match(source,/@font-face[^}]*Noto Naskh Arabic/s,"Noto Naskh Arabic must be bundled locally");
assert.match(source,/@font-face[^}]*Noto Sans Arabic/s,"Noto Sans Arabic must be bundled locally");
assert.match(source,/document\.fonts\.load\(/,"PDF export must wait for the selected Arabic font");
assert.match(source,/face\.includes\("Noto"\)&&!loaded\.length/,"PDF export must stop rather than silently substitute a missing bundled Arabic font");
assert.match(source,/تعذر تحميل مكتبات PDF المحلية/,"Offline dependency errors must not incorrectly ask users to check internet connectivity");
assert.doesNotMatch(source,/تحقق من الاتصال بالإنترنت/,"Bundled local libraries must not report a network requirement");
assert.match(source,/min-height:0/,"Card CSS must honor short user-selected heights");
assert.doesNotMatch(source,/min-height:120px/,"The old hard minimum card height must be removed");
const layoutMatch=source.match(/function calculatePageLayout\(paper, s\)\{[\s\S]*?\n\}/);
assert.ok(layoutMatch,"Shared page-layout function is required");
const calculatePageLayout=vm.runInNewContext("("+layoutMatch[0]+")");
const standard={w:85,h:52,cols:2,gap:4};
const a4=calculatePageLayout("a4",standard);
assert.equal(a4.rowsPerPage,5,"A4 should fit five 52mm rows with 8mm margins and 4mm gaps");
assert.equal(a4.perPage,10,"A4 should fit ten standard cards");
assert.equal(a4.widthFits,true);
assert.equal(a4.heightFits,true);
const letter=calculatePageLayout("letter",standard);
assert.equal(letter.rowsPerPage,4,"Letter should fit four standard card rows");
assert.equal(letter.perPage,8);
const shortCards=calculatePageLayout("a4",{...standard,h:25});
assert.equal(shortCards.heightFits,true,"Short cards must not be rejected by CSS min-height");
assert.equal(shortCards.rowsPerPage,9);
const tooWide=calculatePageLayout("a4",{...standard,cols:3});
assert.equal(tooWide.widthFits,false,"Overflowing layouts must be detected");
assert.ok(source.includes("const {s,pw,ph,margin,scale,perPage,widthFits,heightFits}=pageLayout()"),"Preview must use shared page geometry");
assert.ok(source.includes("layout=pageLayout()"),"PDF export must use shared page geometry");
assert.match(source,/visualCol=s\.cols-1-col/,"PDF card columns must mirror RTL preview order");
assert.match(source,/margin\+visualCol\*\(s\.w\+s\.gap\)/,"PDF x-position must use the mirrored RTL column");
["localStorage.setItem","html2canvas(card","logoData","background-image:linear-gradient"].forEach(token=>assert.ok(source.includes(token),"Missing feature: "+token));
assert.match(source,/function loadSampleData\(\)/,"Sample data must be exposed through a dedicated loader");
assert.match(source,/sampleBtn\)\.addEventListener\("click",loadSampleData\)/,"Sample data button must have an explicit click listener");
assert.match(source,/exportBtn\)\.addEventListener\("click",exportPDF\)/,"PDF export button must be wired to its handler");
assert.match(source,/printBtn\)\.addEventListener\("click"/,"Print button must be wired to its handler");
assert.match(source,/if\(!window\.XLSX\)throw new Error/,"File import must report a missing spreadsheet library");
assert.match(source,/window\.addEventListener\("error"/,"Runtime JavaScript errors must be visible in the app status");
assert.match(source,/id="cancelExportBtn"/,"Long PDF exports must expose a cancel control");
assert.match(source,/exportCancelled=false/,"PDF export cancellation state must be reset for each export");
assert.match(source,/if\(exportCancelled\)throw new Error\("تم إلغاء التصدير بناءً على طلبك\."\)/,"PDF export must stop between card captures when cancelled");
assert.match(source,/cancelBtn\.hidden=true/,"PDF export must restore the cancel control after completion or cancellation");
assert.match(source,/canvas\.width=1;canvas\.height=1/,"PDF export must release canvas memory after each captured card");
console.log("Web tests passed: RTL, offline local libraries/fonts, asset copying, Arabic font loading, short-card sizing, A4/Letter geometry, saved assets, PDF capture, cancellation cleanup, JavaScript syntax.");
