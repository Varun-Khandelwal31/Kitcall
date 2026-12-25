const sizes=['','XS','S','M','L','XL','XXL','3XL','4XL']
function parse(text){
 const people=new Map(),notes=[]
 text.split(/\r?\n/).forEach((raw,i)=>{
 let line=raw.trim().replace(/^(?:\[[\d,.:\/\sAPMapm-]+\]|\d+\/\d+\/\d+,[^–-]*[-–])\s*/,'')
 if(!line)return
 const [head,...tail]=line.split(':')
 let msg=tail.length?tail.join(' '):line
 const nums=[...msg.matchAll(/(?:^|[\s,#-])(\d{1,3})(?=$|[\s,!.])/g)],sz=[...msg.matchAll(/\b(4XL|3XL|XXL|2XL|XL|XS|S|M|L|small|medium|large)\b/gi)]
 if(nums.length>1||sz.length>1||(!sz.length&&!nums.length)||/\b(cancel|remove|not|nahi|don't|or|paid)\b|\?|\d{4}/i.test(msg)){notes.push('Check line '+(i+1)+' manually');return}
 const name=(tail.length?head:msg.replace(/\b(?:size|number|no|jersey|please|actually|change|to|small|medium|large|XS|S|M|L|XL|XXL|[234]XL)\b/gi,'').replace(/[\d.,#-]/g,'')).trim().replace(/\s+/g,' ').toUpperCase()
 if(!/^[\p{L}\p{M} .'-]{1,28}$/u.test(name)){notes.push('Missing print name on line '+(i+1));return}
 const row=people.get(name)||{name,num:'',size:'',paid:false}
 if(people.has(name))notes.push('Merged '+name+' on line '+(i+1)+' · check before saving')
 if(nums.length)row.num=nums[0][1]
 if(sz.length){const s=sz[0][0].toUpperCase();row.size=({SMALL:'S',MEDIUM:'M',LARGE:'L','2XL':'XXL'})[s]||s}
 people.set(name,row)
 })
 return {rows:[...people.values()],notes}
}
function issue(r,rows){
 if(!r.name.trim()||!r.num||!r.size)return 'Incomplete'
 if(rows.some(x=>x!==r&&x.num!==''&&+x.num===+r.num))return 'Duplicate'
 return ''
}
