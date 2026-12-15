const a=[];let n=0;
for(;;){const c=[];for(let i=0;i<20000;i++)c.push({i,s:'x'+i,o:{a:i}});a.push(c);n++;
console.log('heapUsed MB',Math.round(process.memoryUsage().heapUsed/1048576));}
