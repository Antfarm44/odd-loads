const vm=require('vm'),fs=require('fs');const c={console,Math,JSON,Map,Set,Object};c.window=c;vm.createContext(c);
for(const f of ['names.js','data.js','rare.js','makes.js','cast.js','cast2.js','engine.js','show.js','me.js','ways.js','world.js','company.js','contracts.js','../bot.js'])if(fs.existsSync('site/'+f))vm.runInContext(fs.readFileSync('site/'+f,'utf8'),c,{filename:f});module.exports=c;
