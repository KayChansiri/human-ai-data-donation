/* Research adaptation: strict text-only 30 calendar days. Original CDT license retained. */
(function(root){
'use strict';
const LIMIT=128000000, OUT_LIMIT=64000000;
function timestamp(v, platform){const t=platform==='openai'?(typeof v==='number'?v*1000:NaN):(typeof v==='string'?Date.parse(v):NaN);return Number.isFinite(t)&&t>0&&t<=8640000000000000?t:null;}
function messages(c,p){
 if(p==='openai'){
  const map=c?.mapping;if(!map||typeof map!=='object'||Array.isArray(map))throw Error('Unrecognized ChatGPT conversation structure.');
  let k=c.current_node;const path=[],visited=new Set();if(!k||!Object.hasOwn(map,k))throw Error('Conversation has no recognized current branch.');
  while(k){if(visited.has(k)||!Object.hasOwn(map,k))throw Error('Invalid conversation branch.');visited.add(k);const n=map[k];path.push(n.message);k=n.parent;}
  return path.reverse().flatMap(m=>{if(!m||!['user','assistant'].includes(m.author?.role)||m.metadata?.is_visually_hidden_from_conversation||(m.recipient&&m.recipient!=='all')||m.content?.content_type!=='text'||!Array.isArray(m.content.parts))return [];const parts=m.content.parts.filter(x=>typeof x==='string');return parts.some(x=>x.trim())?[{role:m.author.role,t:timestamp(m.create_time,p),parts}]:[];});
 }
 if(!Array.isArray(c?.chat_messages))throw Error('Unrecognized Claude conversation structure.');
 return c.chat_messages.flatMap(m=>{if(!['human','assistant'].includes(m?.sender))return [];const parts=typeof m.text==='string'&&m.text.trim()?[m.text]:Array.isArray(m.content)?m.content.filter(b=>b?.type==='text'&&typeof b.text==='string').map(b=>b.text):[];return parts.some(x=>x.trim())?[{role:m.sender==='human'?'user':'assistant',t:timestamp(m.created_at,p),parts}]:[];});
}
function shape(ms,p,i){const id='conversation-'+i;let first=Infinity,last=-Infinity;for(const m of ms){first=Math.min(first,m.t);last=Math.max(last,m.t);}if(p==='claude')return {uuid:id,name:'Conversation '+i,created_at:new Date(first).toISOString(),updated_at:new Date(last).toISOString(),chat_messages:ms.map((m,j)=>({uuid:id+'-message-'+(j+1),sender:m.role==='user'?'human':'assistant',created_at:new Date(m.t).toISOString(),text:m.parts.join('\n\n'),content:[],attachments:[],files:[]}))};
 const r=id+'-root',mapping={[r]:{id:r,parent:null,children:[],message:null}};let prev=r;ms.forEach((m,j)=>{const k=id+'-message-'+(j+1);mapping[prev].children.push(k);mapping[k]={id:k,parent:prev,children:[],message:{id:k,author:{role:m.role,name:null,metadata:{}},create_time:m.t/1000,update_time:null,content:{content_type:'text',parts:m.parts},metadata:{},recipient:'all',status:'finished_successfully',end_turn:true,weight:1,channel:null}};prev=k;});return {id,conversation_id:id,title:'Conversation '+i,create_time:first/1000,update_time:last/1000,mapping,current_node:prev};}
function selectFiles(files,p){return Array.from(files).filter(f=>p==='openai'?/^conversations(?:-\d+)?(?: \d+| \(\d+\))?\.json$/i.test(f.name):/^(?:(?:anthropic|claude)[_-])?conversations(?:-\d+)?(?: \d+| \(\d+\))?\.json$/i.test(f.name));}
async function prepare(files,p,progress=()=>{}){
 if(!['openai','claude'].includes(p))throw Error('Select a supported platform.');if(!files.length)throw Error('No recognized conversation JSON files selected. Choose the extracted folder using the folder picker, or select conversation JSON files directly; do not drag a folder.');
 if(new Set(files.map(f=>f.name)).size!==files.length)throw Error('Duplicate filenames. Select one export only.');
 const read=async f=>{if(f.size>LIMIT)throw Error(f.name+' exceeds the 128 MB per-file pilot limit. Contact the research team.');let s;try{s=await f.text();}catch{throw Error('Cannot read '+f.name+'. Copy it to a local folder and try again.');}let rows;try{rows=JSON.parse(s);}catch{throw Error('Invalid JSON in '+f.name);}if(!Array.isArray(rows))throw Error(f.name+' is not a conversation array.');return rows;};
 let latest=-Infinity,total=0;const seen=new Set();
 // Match the tested standalone extractor: inspect timestamps without traversing historical branches.
 function dates(c){if(p!=='openai')return messages(c,p).map(m=>m.t);if(!c?.mapping||typeof c.mapping!=='object'||Array.isArray(c.mapping))throw Error('Unrecognized ChatGPT conversation structure.');return Object.values(c.mapping).flatMap(node=>{const m=node?.message;return m&&['user','assistant'].includes(m.author?.role)?[timestamp(m.create_time,p)]:[];});}
 function at(c,f,index,fn){try{return fn(c);}catch(e){throw Error(`${f.name}, record ${index+1}: ${e.message}`);}}
 for(let i=0;i<files.length;i++){progress(`Finding latest eligible message: ${i+1} of ${files.length}`);await new Promise(r=>setTimeout(r,0));for(const [j,c] of (await read(files[i])).entries()){total++;const id=p==='openai'?c?.id||c?.conversation_id:c?.uuid;if(id&&seen.has(id))throw Error('Duplicate conversation IDs. Select one export only.');if(id)seen.add(id);for(const t of at(c,files[i],j,dates))if(t!==null)latest=Math.max(latest,t);}}
 if(!Number.isFinite(latest))throw Error('No dated eligible text messages found.');const last=new Date(latest);last.setHours(0,0,0,0);const start=new Date(last);start.setDate(start.getDate()-29);const end=new Date(last);end.setDate(end.getDate()+1);const day=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;const window=day(start)+' through '+day(last);
 let count=0,bytes=2,n=0;const parts=['['],encoder=new TextEncoder();
 for(let i=0;i<files.length;i++){progress(`Filtering ${i+1} of ${files.length} · ${window}`);await new Promise(r=>setTimeout(r,0));for(const [j,c] of (await read(files[i])).entries()){if(!at(c,files[i],j,dates).some(t=>t!==null&&t>=+start&&t<+end))continue;const ms=at(c,files[i],j,x=>messages(x,p)).filter(m=>m.t!==null&&m.t>=+start&&m.t<+end);if(!ms.length)continue;const s=encoder.encode((count?',':'')+JSON.stringify(shape(ms,p,count+1)));bytes+=s.byteLength;if(bytes>OUT_LIMIT)throw Error('Filtered data exceeds the 64 MB pilot safety limit. Contact the research team; no partial result produced.');parts.push(s);count++;n+=ms.length;}}
 if(!count)throw Error('No eligible text messages in the window.');parts.push(']');return {blob:new Blob(parts,{type:'application/json'}),window,count,messages:n,total};
}
root.ResearchPreprocess={prepare,selectFiles};if(typeof module!=='undefined')module.exports=root.ResearchPreprocess;
})(globalThis);
