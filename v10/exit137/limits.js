const v8=require('v8'),os=require('os');
const mb=x=>x===undefined?'undefined':(x/1048576).toFixed(1)+' MB';
console.log('node',process.version);
console.log('heap_size_limit',v8.getHeapStatistics().heap_size_limit,'=',mb(v8.getHeapStatistics().heap_size_limit));
console.log('os.totalmem',os.totalmem(),'=',mb(os.totalmem()));
const c=process.constrainedMemory();
console.log('constrainedMemory',c,'=',mb(c));
