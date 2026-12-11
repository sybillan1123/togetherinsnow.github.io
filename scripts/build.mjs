import { mkdir, readFile, copyFile, writeFile } from 'node:fs/promises';
const files=[['/','index.html','text/html'],['/style.css','style.css','text/css'],['/prompts.js','prompts.js','text/javascript'],['/app.js','app.js','text/javascript']];
const assets=Object.fromEntries(await Promise.all(files.map(async ([route,file,type])=>[route,[type+'; charset=utf-8',await readFile(file,'utf8')]])));
assets['/snow-background.jpg']=['image/jpeg',(await readFile('snow-background.jpg')).toString('base64')];
const bank=await readFile('prompts.js','utf8');
const worker=await readFile('worker/index.js','utf8');
await Promise.all(['dist/.openai','dist/server'].map(path=>mkdir(path,{recursive:true})));
await Promise.all([
  writeFile('dist/server/index.js',bank+'\n'+worker+'\nexport default createWorker('+JSON.stringify(assets)+');\n'),
  copyFile('.openai/hosting.json','dist/.openai/hosting.json')
]);
