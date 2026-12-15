const {mergeState}=require('./merge.js');let pass=0,fail=0;
const t=(name,ok,ev)=>{console.log((ok?'PASS ':'FAIL ')+name+(ev?'  ['+ev+']':''));ok?pass++:fail++};
// 1. deletion on device A propagates (A removed bm 5 at t=200; B still has it from t=100)
let o=mergeState({_t:3,bm:[],ct:{'bm:5':[200,0]}},{_t:2,bm:[5],ct:{'bm:5':[100,1]}});
t('M1 deletion propagates (bookmark removed on one device stays removed)',!o.bm.includes(5),JSON.stringify(o.bm));
// 2. re-add after deletion wins
o=mergeState({_t:3,bm:[5],ct:{'bm:5':[300,1]}},{_t:2,bm:[],ct:{'bm:5':[200,0]}});
t('M2 re-adding after a deletion wins (newer stamp)',o.bm.includes(5));
// 3. legacy items without stamps are kept (union)
o=mergeState({_t:1,bm:[1]},{_t:2,bm:[2]});t('M3 legacy data without stamps: union, nothing lost',o.bm.includes(1)&&o.bm.includes(2),JSON.stringify(o.bm));
// 4. note deleted on B newer than A's edit
o=mergeState({_t:1,notes:{7:'a'},ct:{'notes:7':[100,1]}},{_t:2,notes:{},ct:{'notes:7':[150,0]}});t('M4 note deletion newer than edit → removed',!('7' in o.notes));
// 5. note edit newer than deletion
o=mergeState({_t:1,notes:{7:'new'},ct:{'notes:7':[200,1]}},{_t:2,notes:{},ct:{'notes:7':[150,0]}});t('M5 note edited after deletion → kept with new text',o.notes[7]==='new');
// 6. different notes edited on both devices → newest text per note
o=mergeState({_t:1,notes:{7:'L'},ct:{'notes:7':[300,1]}},{_t:2,notes:{7:'R'},ct:{'notes:7':[250,1]}});t('M6 same note edited on both → newest edit wins',o.notes[7]==='L',o.notes[7]);
// 7. reading log union, srs later due, khatma read union, scalar settings from newer side
o=mergeState({_t:5,page:10,log:{'2026-12-15':[1]},srs:{604:{due:'2026-12-20'}},kh:{start:'2026-12-15',from:1,read:[1],log:{}}},{_t:2,page:99,log:{'2026-12-15':[2]},srs:{604:{due:'2026-12-16'}},kh:{start:'2026-12-15',from:1,read:[2],log:{}}});
t('M7 log union, khatma pages union, settings from the newer device',o.log['2026-12-15'].length===2&&o.kh.read.length===2&&o.page===10&&o.srs[604].due==='2026-12-20');
// 8. stamps themselves merge (max per key)
o=mergeState({_t:1,ct:{'bm:1':[10,1]}},{_t:2,ct:{'bm:1':[20,0],'mem:3':[5,1]}});t('M8 change stamps merge by newest per item',o.ct['bm:1'][0]===20&&o.ct['mem:3']);
console.log(`\n${pass}/${pass+fail} passed`);process.exit(fail?1:0)
