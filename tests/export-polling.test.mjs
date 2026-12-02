import test from 'node:test';
import assert from 'node:assert/strict';
import { pollExport } from '../src/features/activity/exportPolling.ts';
const flush = () => new Promise(resolve => setImmediate(resolve));

test('polls every 1.5 seconds until DONE and retains server attachment names', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const jobs = [{exportId: 7, status:'PENDING'}, {exportId:7,status:'PROCESSING'}, {
    exportId:7,status:'DONE', document:{fileName:'기록.pdf',downloadUrl:'/api/exports/7/download'},
    attachments:[{attachmentId:4,originalName:'첨부.png',contentType:'image/png',downloadUrl:'/api/attachments/4/download'}],
  }];
  const seen=[];
  let calls=0;
  const stop=pollExport({request:async(path)=>{assert.equal(path,'/api/exports/7'); return jobs[calls++];}},7,j=>seen.push(j),assert.fail);
  await flush();
  t.mock.timers.tick(1499); await flush(); assert.equal(calls,1);
  t.mock.timers.tick(1); await flush(); assert.equal(calls,2);
  t.mock.timers.tick(1500); await flush(); assert.equal(calls,3);
  assert.equal(seen[2].attachments[0].originalName,'첨부.png');
  t.mock.timers.tick(5000); await flush(); assert.equal(calls,3);
  stop();
});

test('canceling polling ignores a late DONE response', async () => {
  let resolve, signal;
  const seen=[];
  const stop=pollExport({request:(_,init)=>{signal=init.signal; return new Promise(r=>resolve=r);}},1,j=>seen.push(j),assert.fail);
  stop();
  assert.equal(signal.aborted,true);
  resolve({exportId:1,status:'DONE'});
  await flush();
  assert.deepEqual(seen,[]);
});

test('failed status and network errors stop polling', async (t) => {
  t.mock.timers.enable({apis:['setTimeout']});
  for (const failure of [false,true]) {
    let calls=0; const results=[],errors=[];
    const stop=pollExport({request:async()=>{calls++; if(failure) throw new Error('offline'); return {exportId:1,status:'FAILED'};}},1,j=>results.push(j),e=>errors.push(e));
    await flush(); t.mock.timers.tick(10000); await flush();
    assert.equal(calls,1); assert.equal(errors.length,failure?1:0); assert.equal(results.length,failure?0:1);
    stop();
  }
});
