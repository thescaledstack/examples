const a=[];let mb=0;
for(;;){const b=Buffer.alloc(16*1024*1024);b.fill(1);a.push(b);mb+=16;console.log('offheap MB',mb);}
