// اختار قضية من الرئيسية: النوع، العدد، القضية. click: دالة بتدوس على selector
const cases=new Function(require('fs').readFileSync(__dirname+'/../src/cases.js','utf8')+';return CASES')();
module.exports=async(click,id,n)=>{const c=cases.find(x=>x.id===id);await click(`[data-a=cat][data-i=${c.level==='خاص'?'special':'normal'}]`);await click(`[data-a=num][data-i="${n}"]`);await click(`[data-a=case][data-i=${id}]`)};
