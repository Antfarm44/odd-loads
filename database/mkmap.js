const fs=require('fs'),topo=require('topojson-client'),simp=require('topojson-simplify');
(async()=>{const d3=await import('d3-geo');
const D=JSON.parse(fs.readFileSync('data.json'));
let us=JSON.parse(fs.readFileSync('node_modules/us-atlas/states-albers-10m.json'));
us=simp.presimplify(us);us=simp.simplify(us,0.25);
const drop=new Set(['02','15','72','60','66','69','78']);
us.objects.states.geometries=us.objects.states.geometries.filter(g=>!drop.has(g.id));
const p=d3.geoPath().digits(1);
const land=p(topo.merge(us,us.objects.states.geometries)),lines=p(topo.mesh(us,us.objects.states,(a,b)=>a!==b));
const pr=d3.geoAlbersUsa().scale(1300).translate([487.5,305]);
D.cities=D.cities.map(c=>{const q=pr([c[2],c[1]]);return[c[0],+q[0].toFixed(1),+q[1].toFixed(1),c[3]]});
const E=new Set(D.edges.map(e=>e[0]+'|'+e[1]));D.bends=Object.fromEntries(Object.entries(D.bends).map(([k,v])=>{if(!E.has(k))throw Error('no road '+k);return[k,v.map(c=>pr([c[1],c[0]]).map(x=>+x.toFixed(2)))]}));
D.land=land;D.lines=lines;
fs.writeFileSync('site/data.js','// Built from the Shipping game database. Edit the database, then rebuild this file.\nwindow.DATA='+JSON.stringify(D).replace(/</g,'\\u003c').replace(/,"(vehicles|trailers|gear|cities|edges|bends|adj|sr|reg|cust|reason|cond|first|only|tw|land|lines)":/g,',\n"$1":')+';\n');
console.log(land.length,lines.length,fs.statSync('site/data.js').size)})()
