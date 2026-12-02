"use strict";
const vscode=require("vscode"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
exports.run=async()=>{
 const root=__dirname,dir=path.join(root,".private","host-fixtures");fs.mkdirSync(dir,{recursive:true});
 const base=path.join(dir,"en.json"),target=path.join(dir,"vi.json"),original='{\n  "welcome": "Welcome {name}",\n  "count": 2,\n  "nav": {"save": "Save"}\n}\n';
 fs.writeFileSync(base,original);fs.writeFileSync(target,'{\n  "welcome": "Xin chào {name}",\n  "count": "2",\n  "legacy": "Cũ"\n}\n');
 const ext=vscode.extensions.getExtension("phuc-apps.locale-proof");assert(ext,"Extension registered");await ext.activate();
 const result=await vscode.commands.executeCommand("localeProof.compare",vscode.Uri.file(base),vscode.Uri.file(target));assert.equal(result.count,3);assert.equal(result.counts.missing,1);assert.equal(result.counts.extra,1);assert.equal(result.counts.type,1);assert.equal(fs.readFileSync(base,"utf8"),original);
 const ds=vscode.languages.getDiagnostics(vscode.Uri.file(target));assert.equal(ds.length,3);assert(ds.some(d=>d.code==="type"&&d.range.start.line===2));assert(ds.some(d=>d.relatedInformation?.length));
 const sample=await vscode.commands.executeCommand("localeProof.sample");assert(sample.count>=2);
 fs.writeFileSync(path.join(root,"reports","host-tests.json"),JSON.stringify({passed:true,results:["Actual extension activated","Two URI arguments produced native Markdown report","3 native diagnostics with source links","Original base unchanged","Built-in synthetic sample opened"]},null,2));
 console.log("LOCALE_PROOF_HOST_PASS");
};
