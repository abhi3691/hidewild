import {spawn} from 'node:child_process';
const children=[spawn(process.execPath,['server.mjs'],{stdio:'inherit'}),spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','0.0.0.0'],{stdio:'inherit'})];
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{children.forEach(c=>c.kill());process.exit()});
children.forEach(c=>c.on('exit',()=>{children.forEach(other=>other.kill());process.exit()}));
