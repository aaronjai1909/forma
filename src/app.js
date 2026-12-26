'use strict';
const KEY='forma_finance_v1';
const TYPES=['Spending','Sinking Fund','Long-Term Investing'];
const CURRENCY=['₱','$','€','£','¥','S$','A$'];
const colors={
 'Spending':{main:'#8eaf98',bg:'var(--green-bg)',icon:'◈',class:'spending'},
 'Sinking Fund':{main:'#aa95cc',bg:'var(--purple-bg)',icon:'◎',class:'sinking'},
 'Long-Term Investing':{main:'#7d9fc5',bg:'var(--blue-bg)',icon:'↗',class:'investing'}
};
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function monthNow(){return today().slice(0,7)}
const SCHEMA_VERSION=4;
const sample={
 schemaVersion:SCHEMA_VERSION,history:[],lastSaved:null,lastExported:null,
 currency:'₱',theme:'auto',mode:'actual',allocationMode:'blank',selectedMonth:monthNow(),
 baseIncome:0,sideIncome:0,bonus:0,rollover:true,
 profile:{name:'',label:'Your money, your direction.',initials:'F'},
 buckets:[],transactions:[],
 scenario:'moderate',growth:{conservative:0,moderate:0,optimistic:0},
 projectionYears:10,projectionSalaryGrowth:0,projectionScope:'all'
};
const demoSample={
 schemaVersion:SCHEMA_VERSION,history:[],lastSaved:null,lastExported:null,
 currency:'₱',theme:'auto',mode:'actual',allocationMode:'custom',selectedMonth:monthNow(),baseIncome:45000,sideIncome:3000,bonus:2000,
 rollover:true,profile:{name:'',label:'Your money, your direction.',initials:'F'},
 buckets:[
  {id:'b1',name:'Daily Spending',type:'Spending',percent:40,target:0,targetDate:'',opening:0,completed:false,archived:false},
  {id:'b2',name:'Emergency Fund',type:'Sinking Fund',percent:20,target:100000,targetDate:'2027-12-31',opening:15000,completed:false,archived:false},
  {id:'b3',name:'Travel Fund',type:'Sinking Fund',percent:10,target:50000,targetDate:'2027-08-01',opening:5000,completed:false,archived:false},
  {id:'b4',name:'Investments',type:'Long-Term Investing',percent:20,target:0,targetDate:'',opening:12000,completed:false,archived:false},
  {id:'b5',name:'Wedding Fund',type:'Sinking Fund',percent:10,target:150000,targetDate:'2033-12-01',opening:0,completed:false,archived:false}
 ],
 transactions:[
  {id:'t1',date:today(),type:'Expense',bucket:'b1',to:'',note:'Groceries',amount:1800},
  {id:'t2',date:today(),type:'Expense',bucket:'b1',to:'',note:'Transportation',amount:650},
  {id:'t3',date:today(),type:'Transfer',bucket:'b2',to:'b4',note:'Move to investments',amount:1000}
 ],
 scenario:'moderate',growth:{conservative:3,moderate:6,optimistic:9},projectionYears:10,projectionSalaryGrowth:5,projectionScope:'all'
};
let data=loadData(),currentView='dashboard',pendingGoal=null,toastTimer=null;
let osMedia=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
function clamp(n,min,max){return Math.min(max,Math.max(min,Number.isFinite(Number(n))?Number(n):min))}
function validMonth(v){return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v||''))}
function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;const d=new Date(v+'T00:00:00');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v}
function safeText(v,max=120){return String(v??'').slice(0,max)}
function isBundledDemoSeed(d){
 // Older Forma builds could leave the built-in demo portfolio in localStorage.
 // Clear only that exact untouched starter dataset; never clear a user's customized data.
 const names=['Daily Spending','Emergency Fund','Travel Fund','Investments','Wedding Fund'];
 const txNotes=['Groceries','Transportation','Move to investments'];
 return Array.isArray(d?.buckets)&&d.buckets.length===5&&
  d.buckets.every((b,i)=>b.id===`b${i+1}`&&b.name===names[i])&&
  Number(d.baseIncome)===45000&&Number(d.sideIncome)===3000&&Number(d.bonus)===2000&&
  Array.isArray(d.transactions)&&d.transactions.length===3&&
  txNotes.every(note=>d.transactions.some(t=>t.note===note));
}
function loadData(){
 try{
  const raw=localStorage.getItem(KEY);
  if(raw){
   const parsed=JSON.parse(raw);let clean=sanitizeData(parsed);clean.schemaVersion=SCHEMA_VERSION;
   if(isBundledDemoSeed(clean)){
    // Migrate the old pre-filled demo screen to the intended blank first-run experience.
    const blank=structuredClone(sample);
    blank.currency=clean.currency;blank.theme=clean.theme;blank.profile={...clean.profile};
    try{localStorage.setItem(KEY,JSON.stringify(blank));}catch(e){}
    return blank;
   }
   return clean;
  }
 }catch(e){}
 return structuredClone(sample);
}
function sanitizeData(raw){
 const d=raw&&typeof raw==='object'?raw:{};
 const clean={
  schemaVersion:SCHEMA_VERSION,history:[],lastSaved:validTimestamp(d.lastSaved)?d.lastSaved:null,lastExported:validTimestamp(d.lastExported)?d.lastExported:null,
  currency:CURRENCY.includes(d.currency)?d.currency:'₱',
  theme:['light','dark','auto'].includes(d.theme)?d.theme:'auto',
  mode:['actual','projected'].includes(d.mode)?d.mode:'actual',
  allocationMode:['blank','50-30-20','60-40','70-20-10','80-20','pay-yourself-first','custom'].includes(d.allocationMode)?d.allocationMode:(Array.isArray(d.buckets)&&d.buckets.length?'custom':'blank'),
  selectedMonth:validMonth(d.selectedMonth)?d.selectedMonth:monthNow(),
  baseIncome:clamp(d.baseIncome??0,0,1e12),sideIncome:clamp(d.sideIncome??0,0,1e12),bonus:clamp(d.bonus??0,0,1e12),
  rollover:d.rollover!==false,
  profile:{name:safeText(d.profile?.name||'',40),label:safeText(d.profile?.label||'Your money, your direction.',40),initials:safeText(d.profile?.initials||'F',3).toUpperCase()},
  buckets:[],transactions:[],
  scenario:['conservative','moderate','optimistic'].includes(d.scenario)?d.scenario:'moderate',
  growth:{conservative:clamp(d.growth?.conservative??0,0,20),moderate:clamp(d.growth?.moderate??0,0,20),optimistic:clamp(d.growth?.optimistic??0,0,20)},
  projectionYears:clamp(d.projectionYears??10,1,40),
  projectionSalaryGrowth:clamp(d.projectionSalaryGrowth??0,0,20),
  projectionScope:['all','investing'].includes(d.projectionScope)?d.projectionScope:'all'
 };
 const ids=new Set();
 if(Array.isArray(d.buckets))d.buckets.slice(0,200).forEach((b,i)=>{
  if(!b||typeof b!=='object')return;
  let bid=safeText(b.id||('bucket-'+i),80);if(ids.has(bid))bid='bucket-'+i+'-'+ids.size;ids.add(bid);
  clean.buckets.push({id:bid,name:safeText(b.name||'Untitled bucket',35)||'Untitled bucket',
   type:TYPES.includes(b.type)?b.type:'Spending',percent:clamp(b.percent,0,100),
   target:clamp(b.target,0,1e12),targetDate:validDate(b.targetDate)?b.targetDate:'',
   opening:clamp(b.opening,0,1e12),completed:!!b.completed,archived:!!b.archived});
 });
 const bucketIds=new Set(clean.buckets.map(b=>b.id));
 const txIds=new Set();
 if(Array.isArray(d.transactions))d.transactions.slice(0,10000).forEach((t,i)=>{
  if(!t||typeof t!=='object'||!['Income','Expense','Transfer'].includes(t.type))return;
  if(!validDate(t.date))return;
  const amount=clamp(t.amount,0,1e12);if(amount<=0)return;
  let tid=safeText(t.id||('tx-'+i),80);if(txIds.has(tid))tid='tx-'+i+'-'+txIds.size;txIds.add(tid);
  const bucket=bucketIds.has(t.bucket)?t.bucket:'';
  const to=t.type==='Transfer'&&bucketIds.has(t.to)?t.to:'';
  if(t.type==='Expense'&&!bucket)return;
  if(t.type==='Transfer'&&(!bucket||!to||bucket===to))return;
  clean.transactions.push({id:tid,date:t.date,type:t.type,bucket:t.type==='Income'?bucket:bucket,to,
   note:safeText(t.note,120),amount});
 });
 clean.history=Array.isArray(d.history)?d.history.slice(-20).filter(h=>h&&typeof h==='object'&&typeof h.label==='string'&&h.before&&typeof h.before==='object').map(h=>({id:safeText(h.id||id(),80),label:safeText(h.label,80),at:validTimestamp(h.at)?h.at:new Date().toISOString(),before:sanitizeSnapshot(h.before)})):[];
 return clean;
}
function validTimestamp(v){return typeof v==='string'&&!Number.isNaN(Date.parse(v))}
function sanitizeSnapshot(v){const x=sanitizeData({...v,history:[]});x.history=[];return {schemaVersion:SCHEMA_VERSION,currency:x.currency,theme:x.theme,mode:x.mode,allocationMode:x.allocationMode,selectedMonth:x.selectedMonth,baseIncome:x.baseIncome,sideIncome:x.sideIncome,bonus:x.bonus,rollover:x.rollover,profile:x.profile,buckets:x.buckets,transactions:x.transactions,scenario:x.scenario,growth:x.growth,projectionYears:x.projectionYears,projectionSalaryGrowth:x.projectionSalaryGrowth,projectionScope:x.projectionScope,lastSaved:null,lastExported:null}}
function save(){data.schemaVersion=SCHEMA_VERSION;data.lastSaved=new Date().toISOString();try{localStorage.setItem(KEY,JSON.stringify(data));updateDataStatus()}catch(e){showToast('Could not save. Browser storage may be full.')}}
let redoStack=[];
function recordHistory(label){
 const now=Date.now(),last=data.history?.[data.history.length-1];
 if(last&&last.label===label&&now-Date.parse(last.at)<1200)return;
 redoStack=[];
 const before=sanitizeSnapshot(data);const entry={id:id(),label:safeText(label,80),at:new Date(now).toISOString(),before};
 data.history=(data.history||[]).concat(entry).slice(-20);
 while(data.history.length>1&&JSON.stringify(data.history).length>450000)data.history.shift();
}
function restoreHistory(entryId,pushRedo=false){
 const i=(data.history||[]).findIndex(h=>h.id===entryId);if(i<0)return;
 const entry=data.history[i],remaining=data.history.filter(h=>h.id!==entryId);
 if(pushRedo)redoStack.push({label:entry.label,snapshot:sanitizeSnapshot(data)});
 const restored=sanitizeData(entry.before);restored.history=remaining;restored.lastExported=data.lastExported;
 data=restored;save();render();renderRecovery();showToast('Undone: '+entry.label+'.');
}
function undoLatest(){const h=data.history?.[data.history.length-1];if(!h){showToast('Nothing to undo.');return}restoreHistory(h.id,true)}
function redoLatest(){
 const item=redoStack.pop();if(!item){showToast('Nothing to redo.');return}
 const before=sanitizeSnapshot(data),history=(data.history||[]).concat([{id:id(),label:'Redo: '+item.label,at:new Date().toISOString(),before}]).slice(-20);
 const restored=sanitizeData(item.snapshot);restored.history=history;restored.lastExported=data.lastExported;
 data=restored;save();render();renderRecovery();showToast('Redone: '+item.label+'.');
}
function updateDataStatus(){const el=document.getElementById('dataStatus');if(!el)return;const f=v=>v?new Date(v).toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'}):'—';el.textContent='Last saved: '+f(data.lastSaved)+' · Last exported: '+f(data.lastExported)}
function renderRecovery(){const el=document.getElementById('recoveryList');if(!el)return;const items=(data.history||[]).slice().reverse();el.innerHTML=items.length?items.map(h=>`<div class="row" style="justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)"><span>${escapeHTML(h.label)} <small>· ${new Date(h.at).toLocaleString('en-PH',{dateStyle:'short',timeStyle:'short'})}</small></span><button class="btn small" onclick="restoreHistory('${h.id}')">Restore</button></div>`).join(''):'No recoverable changes yet.'}
function money(n){return data.currency+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:0,maximumFractionDigits:2})}
function escapeHTML(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function id(){return 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function showToast(s,undo=false){const t=document.getElementById('toast');t.innerHTML=escapeHTML(s)+(undo?' <button class="btn small" style="margin-left:10px;padding:4px 8px;background:transparent;border-color:#ffffff66;color:inherit" onclick="undoLatest()">Undo</button>':'');t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),4500)}
function openModal(mid){document.getElementById(mid).classList.add('open')}
function closeModal(mid){document.getElementById(mid).classList.remove('open')}
function backdropClose(e,mid){if(e.target.id===mid)closeModal(mid)}
function applyTheme(){
 const effective=data.theme==='auto'?(osMedia?.matches?'dark':'light'):data.theme;
 document.documentElement.dataset.theme=effective;
 const meta=document.querySelector('meta[name="theme-color"]');
 meta.content=effective==='dark'?'#151a1d':(data.mode==='projected'?'#f3f5f9':'#f6f7f5');
 document.documentElement.style.colorScheme=effective;
 document.querySelectorAll('[data-theme-choice]').forEach(b=>b.classList.toggle('active',b.dataset.themeChoice===data.theme));
 const slider=document.getElementById('themeSlider');
 if(slider)slider.value=data.theme==='light'?0:(data.theme==='dark'?2:1);
 const txt=document.getElementById('themeCurrentText');
 if(txt)txt.textContent=data.theme==='light'?'Light':(data.theme==='dark'?'Dark':'Auto (device)');
 if(data.mode==='projected')requestAnimationFrame(drawProjectionFromState);
}
function setThemeFromSlider(val){
 const map=['light','auto','dark'];
 setTheme(map[Number(val)]||'auto');
}
function setTheme(theme){if(!['light','dark','auto'].includes(theme))return;data.theme=theme;save();applyTheme();if(data.mode==='projected')requestAnimationFrame(drawProjectionFromState);showToast('Theme: '+theme.charAt(0).toUpperCase()+theme.slice(1)+'.')}
function handleOSTheme(){if(data.theme==='auto')applyTheme()}
if(osMedia){if(osMedia.addEventListener)osMedia.addEventListener('change',handleOSTheme);else if(osMedia.addListener)osMedia.addListener(handleOSTheme)}
const ALLOCATION_PRESETS={
 '50-30-20':[
  ['Needs / Spending','Spending',50],['Wants / Lifestyle','Spending',30],['Savings & Investments','Long-Term Investing',20]
 ],
 '60-40':[
  ['Living & Essentials','Spending',40],['Wealth-Building / Savings & Investments','Long-Term Investing',60]
 ],
 '70-20-10':[
  ['Living Expenses','Spending',70],['Savings & Debt Payoff','Sinking Fund',20],['Investing / Giving','Long-Term Investing',10]
 ],
 '80-20':[
  ['Living & Spending','Spending',80],['Savings & Investments','Long-Term Investing',20]
 ],
 'pay-yourself-first':[
  ['Savings & Investments','Long-Term Investing',25],['Fixed Essentials','Spending',45],['Flexible Spending','Spending',30]
 ]
};
function allocationModeLabel(mode){
 return ({blank:'Blank / None','50-30-20':'50 / 30 / 20','60-40':'60 / 40','70-20-10':'70 / 20 / 10','80-20':'80 / 20','pay-yourself-first':'Pay Yourself First',custom:'Custom'})[mode]||'Blank / None';
}
function syncAllocationModeSelectors(){
 ['onboardingAllocationMode','bucketAllocationMode','settingsAllocationMode'].forEach(k=>{const el=document.getElementById(k);if(el)el.value=data.allocationMode||'blank'});
 const onboarding=document.getElementById('allocationOnboarding');
 if(onboarding)onboarding.style.display=data.allocationMode==='blank'?'block':'none';
}
function setAllocationMode(mode){
 const valid=['blank','50-30-20','60-40','70-20-10','80-20','pay-yourself-first','custom'];
 if(!valid.includes(mode))return;
 if(mode===data.allocationMode){syncAllocationModeSelectors();return}
 if(mode==='custom'){
  recordHistory('Switched to Custom allocation mode');data.allocationMode='custom';save();render();showToast(data.buckets.length?'Custom mode enabled. Your buckets were kept.':'Custom mode enabled. Add your first category.',true);return;
 }
 if(mode==='blank'){
  if(data.buckets.length||data.transactions.length){
   recordHistory('Returned to Blank allocation mode');
   data.buckets=[];data.transactions=[];data.baseIncome=0;data.sideIncome=0;data.bonus=0;
  }
  data.allocationMode='blank';save();render();showToast('Blank / Unconfigured mode. Your buckets and ledger were cleared; Undo is available.',true);return;
 }
 const preset=ALLOCATION_PRESETS[mode];if(!preset)return;
 recordHistory('Applied '+allocationModeLabel(mode)+' preset');
 data.allocationMode=mode;
 data.buckets=preset.map(([name,type,percent])=>({id:id(),name,type,percent,target:0,targetDate:'',opening:0,completed:false,archived:false}));
 data.transactions=[];
 save();render();showToast(allocationModeLabel(mode)+' buckets created with zero balances.',true);
}
function totalPercent(){return data.buckets.filter(b=>!b.archived).reduce((s,b)=>s+b.percent,0)}
function monthTransactions(month){return data.transactions.filter(t=>t.date.slice(0,7)===month)}
function loggedIncome(month){return monthTransactions(month).filter(t=>t.type==='Income').reduce((s,t)=>s+t.amount,0)}
function monthlyIncome(month){return data.baseIncome+data.sideIncome+data.bonus+loggedIncome(month)}
function target(b,month){return monthlyIncome(month)*b.percent/100}
function monthOut(b,month){return monthTransactions(month).filter(t=>(t.type==='Expense'||t.type==='Transfer')&&t.bucket===b.id).reduce((s,t)=>s+t.amount,0)}
function monthIn(b,month){return monthTransactions(month).filter(t=>(t.type==='Income'&&t.bucket===b.id)||(t.type==='Transfer'&&t.to===b.id)).reduce((s,t)=>s+t.amount,0)}
function bucketBalanceAt(b,month){
 let bal=b.opening;
 data.transactions.filter(t=>t.date.slice(0,7)<=month).sort((a,b)=>a.date.localeCompare(b.date)).forEach(t=>{
  if(t.bucket===b.id){if(t.type==='Income')bal+=t.amount;else if(t.type==='Expense'||t.type==='Transfer')bal-=t.amount}
  if(t.type==='Transfer'&&t.to===b.id)bal+=t.amount;
 });
 return bal;
}
function rolloverCarry(b,month){
 if(!data.rollover||b.type!=='Spending')return 0;
 // Opening balance is a starting balance, not income. Carry it forward even
 // when there are no historical transactions for this bucket.
 const relevantMonths=data.transactions.filter(t=>t.date.slice(0,7)<=month).map(t=>t.date.slice(0,7));
 const first=relevantMonths.length?relevantMonths.sort()[0]:month;
 let carry=b.opening;
 const start=new Date(first+'-01T00:00:00');
 const end=new Date(month+'-01T00:00:00');
 const cursor=new Date(start.getFullYear(),start.getMonth(),1);
 while(cursor<end){
  const m=cursor.getFullYear()+'-'+String(cursor.getMonth()+1).padStart(2,'0');
  const available=monthlyIncome(m)*b.percent/100+carry;
  carry=Math.max(0,available-monthOut(b,m));
  cursor.setMonth(cursor.getMonth()+1);
 }
 return carry;
}
function spendingAvailable(b,month){return target(b,month)+rolloverCarry(b,month)}
function allocationUsed(month){return monthTransactions(month).filter(t=>t.type==='Expense').reduce((s,t)=>s+t.amount,0)}
function availableCash(month){
 const opening=data.buckets.reduce((s,b)=>s+b.opening,0);
 const flows=data.transactions.filter(t=>t.date.slice(0,7)<=month).reduce((s,t)=>s+(t.type==='Income'?t.amount:t.type==='Expense'?-t.amount:0),0);
 return opening+flows;
}
function fmtDate(d){return d?new Date(d+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}):'—'}
function selectedMonth(){return validMonth(data.selectedMonth)?data.selectedMonth:monthNow()}
function renderPulse(){
 const el=document.getElementById('pulseCard');if(!el)return;
 const m=selectedMonth(),inc=monthlyIncome(m),spent=allocationUsed(m),cash=availableCash(m);
 const dObj=new Date(m+'-01T12:00:00');
 document.getElementById('pulseMonthTag').textContent=dObj.toLocaleDateString('en-PH',{month:'long',year:'numeric'});
 // Savings rate
 let savingsText='—',savingsNote='Add income to calculate';
 if(inc>0){
  const sr=Math.round(((inc-spent)/inc)*100);
  savingsText=sr+'%';
  savingsNote=sr>=20?'Strong cushion this month':sr>=0?'Positive cash flow':'Spending exceeds income';
 }
 document.getElementById('pulseSavingsRate').textContent=savingsText;
 document.getElementById('pulseSavingsNote').textContent=savingsNote;
 // Runway
 let runwayText='—',runwayNote='Log expenses to estimate';
 if(spent>0){
  const mo=Math.max(0,cash/spent);
  runwayText=mo>=12?mo.toFixed(1)+' mos':mo.toFixed(1)+' mos';
  runwayNote=cash<=0?'No cash buffer yet':"Available cash ÷ this month's spend";
 }else if(cash>0){
  runwayText='Open';
  runwayNote='No expenses logged this month';
 }
 document.getElementById('pulseRunway').textContent=runwayText;
 document.getElementById('pulseRunwayNote').textContent=runwayNote;
 // Month pacing
 const now=new Date();
 const isCurrentMonth=(m===monthNow());
 const daysInMonth=new Date(dObj.getFullYear(),dObj.getMonth()+1,0).getDate();
 const dayNum=isCurrentMonth?now.getDate():daysInMonth;
 const elapsedPct=Math.round((dayNum/daysInMonth)*100);
 let pacingText='—',pacingNote=`${elapsedPct}% of month elapsed`;
 const totalTarget=data.buckets.filter(b=>!b.archived&&b.type==='Spending').reduce((s,b)=>s+spendingAvailable(b,m),0);
 if(totalTarget>0&&spent>0){
  const usedPct=Math.round((spent/totalTarget)*100);
  pacingText=usedPct+'% used';
  pacingNote=`vs. ${elapsedPct}% of month elapsed`;
 }else if(inc>0&&spent>0){
  const usedPct=Math.round((spent/inc)*100);
  pacingText=usedPct+'% of inc.';
  pacingNote=`vs. ${elapsedPct}% of month elapsed`;
 }
 document.getElementById('pulsePacing').textContent=pacingText;
 document.getElementById('pulsePacingNote').textContent=pacingNote;
 // Calm insight & status pill
 const statusEl=document.getElementById('pulseStatus');
 const insightEl=document.getElementById('pulseInsightText');
 if(inc===0&&spent===0&&cash===0){
  statusEl.textContent='Ready';statusEl.className='pill spending';
  insightEl.textContent='Add your monthly income or log your first entry to see personalized pacing, savings rate, and cash runway.';
 }else if(inc>0&&spent>inc){
  statusEl.textContent='Over pace';statusEl.className='pill expense';
  insightEl.textContent="Expenses are currently above this month's income. Consider pausing non-essential spending or reviewing your bucket splits.";
 }else if(inc>0&&((inc-spent)/inc)>=0.2){
  statusEl.textContent='On track';statusEl.className='pill spending';
  insightEl.textContent=`You are keeping ${Math.round(((inc-spent)/inc)*100)}% of this month's income so far—healthy room for your goals.`;
 }else{
  statusEl.textContent='Steady';statusEl.className='pill investing';
  insightEl.textContent='Your cash flow is positive. Check your Sinking Funds or Investments to put surplus cash to work.';
 }
}
function render(){
 applyTheme();
 document.getElementById('today').textContent=new Date().toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
 document.getElementById('headerLabel').textContent='Your money, your direction.';
 document.getElementById('avatar').textContent=data.profile.initials||'F';
 const pNameEl=document.getElementById('profileName');if(pNameEl)pNameEl.value=data.profile.name||'';
 
 document.getElementById('profileInitials').value=data.profile.initials;
 if(currentView==='dashboard'){
  document.getElementById('pageTitle').textContent=data.profile.name?'Hi, '+data.profile.name:'Financial overview';
 }
 renderPulse();
 document.getElementById('currencySelect').value=data.currency;
 document.getElementById('rolloverSetting').checked=data.rollover;
 updateDataStatus();renderRecovery();syncAllocationModeSelectors();
 document.getElementById('actualBtn').classList.toggle('active',data.mode==='actual');
 document.getElementById('projectedBtn').classList.toggle('active',data.mode==='projected');
 // Only switch the actual/projected panels while the dashboard itself is active.
 if(currentView==='dashboard'){
  document.getElementById('actualView').classList.toggle('active',data.mode==='actual');
  document.getElementById('projectedView').classList.toggle('active',data.mode==='projected');
 }
 document.getElementById('monthSelect').value=selectedMonth();
 const m=selectedMonth(),inc=monthlyIncome(m),used=allocationUsed(m),sum=totalPercent();
 document.getElementById('incomeStat').textContent=money(inc);
 document.getElementById('targetStat').textContent=money(data.buckets.filter(b=>!b.archived).reduce((s,b)=>s+target(b,m),0));
 document.getElementById('actualStat').textContent=money(used);
 document.getElementById('unallocatedStat').textContent=money(inc*(100-sum)/100);
 document.getElementById('allocationFoot').textContent=sum===100?'Your income is fully allocated':sum>100?'Your allocation exceeds income':'Available to allocate';
 document.getElementById('cashStat').textContent=money(availableCash(m));
 document.getElementById('baseIncome').textContent=money(data.baseIncome);
 document.getElementById('extraIncome').textContent=money(data.sideIncome+data.bonus+loggedIncome(m));
 document.getElementById('activityCaption').textContent='Transactions in '+new Date(m+'-01T12:00:00').toLocaleDateString('en-PH',{month:'long',year:'numeric'});
 renderAllocation();renderProgress();renderGoals();renderTransactions();renderEditor();updateProjection();
}
function renderAllocation(){
 const active=data.buckets.filter(b=>!b.archived);
 document.getElementById('allocationBar').innerHTML=active.map(b=>`<div class="segment" style="width:${b.percent}%;background:${colors[b.type].main}"></div>`).join('');
 document.getElementById('allocationLegend').innerHTML=TYPES.map(type=>{
  const pct=active.filter(b=>b.type===type).reduce((s,b)=>s+b.percent,0);
  return `<span class="legend-item"><i class="dot" style="background:${colors[type].main}"></i>${type} ${pct.toFixed(1)}%</span>`;
 }).join('');
}
function renderProgress(){
 const m=selectedMonth(),el=document.getElementById('bucketProgress'),active=data.buckets.filter(b=>!b.archived);
 if(!active.length){el.innerHTML='<div class="empty">Your buckets will appear here once you choose an allocation rule. Start with a preset or create your own in Buckets.</div>';return}
 el.innerHTML=active.map(b=>{
  const c=colors[b.type],bal=bucketBalanceAt(b,m),out=monthOut(b,m),available=b.type==='Spending'?spendingAvailable(b,m):bal+monthOut(b,m);
  const p=b.type==='Spending'?(available>0?out/available*100:0):(b.target>0?bal/b.target*100:0);
  const description=b.type==='Spending'?money(out)+' used this month':b.target?money(bal)+' / '+money(b.target):money(bal)+' current balance';
  return `<div class="bucket-row">
   <div class="bucket-main"><div class="bucket-icon" style="background:${c.bg};color:${c.main}">${c.icon}</div><div style="min-width:0"><div class="bucket-name">${escapeHTML(b.name)}</div><div class="bucket-type">${escapeHTML(b.type)} · ${b.percent.toFixed(1)}%</div></div></div>
   <div class="bucket-numbers">${money(bal)}</div><div class="bucket-meta"><span>${description}</span><span>${b.type==='Spending'?money(Math.max(0,available-out))+' left':b.target?Math.min(100,Math.max(0,p)).toFixed(0)+'% complete':'Monthly target '+money(target(b,m))}</span></div>
   <div class="progress" style="grid-column:1/-1"><div style="width:${Math.min(100,Math.max(0,p))}%;background:${c.main}"></div></div>
  </div>`;
 }).join('');
}
function renderGoals(){
 const goals=data.buckets.filter(b=>!b.archived&&b.type==='Sinking Fund');
 document.getElementById('goalsList').innerHTML=goals.length?goals.map(b=>{
  const bal=bucketBalanceAt(b,selectedMonth()),p=b.target?bal/b.target*100:0;
  return `<div class="goal-item"><div class="goal-top"><span class="goal-title">${escapeHTML(b.name)}</span><span class="goal-percent">${Math.min(100,Math.max(0,p)).toFixed(0)}%</span></div>
   <div class="goal-track"><div style="width:${Math.min(100,Math.max(0,p))}%"></div></div>
   <div class="goal-foot"><span>${money(bal)} saved</span><span>${b.target?money(b.target):'No target'}</span></div>${b.targetDate?`<div class="sub">Target · ${fmtDate(b.targetDate)}</div>`:''}</div>`;
 }).join(''):'<div class="empty">No savings goals yet. Choose an allocation preset or add a Sinking Fund bucket in Custom mode.</div>';
}
function renderTransactions(){
 const m=selectedMonth(),rows=document.getElementById('transactionRows');
 const list=monthTransactions(m).sort((a,b)=>b.date.localeCompare(a.date));
 rows.innerHTML=list.length?list.map(t=>{
  const b=data.buckets.find(x=>x.id===t.bucket),to=data.buckets.find(x=>x.id===t.to),typ=t.type.toLowerCase();
  const sign=t.type==='Expense'?'−':t.type==='Income'?'+':'↔';
  return `<tr><td><b>${escapeHTML(t.note||t.type)}</b></td><td>${fmtDate(t.date)}</td><td><span class="pill ${typ}">${t.type}</span></td>
   <td>${escapeHTML(b?.name||(t.type==='Income'?'Unrouted income':'—'))}${to?' → '+escapeHTML(to.name):''}</td>
   <td class="amount ${t.type==='Income'?'positive':t.type==='Expense'?'negative':''}">${sign}${money(t.amount)}</td>
   <td><button class="btn small danger" onclick="deleteTransaction('${t.id}')">×</button></td></tr>`;
 }).join(''):'<tr><td colspan="6" class="empty">No entries for this month yet. Add your first transaction when you&apos;re ready.</td></tr>';
}
function renderEditor(){
 const sum=totalPercent(),active=data.buckets.filter(b=>!b.archived);
 document.getElementById('allocationTotal').textContent=sum.toFixed(1)+'%';
 document.getElementById('editorBar').innerHTML=active.map(b=>`<div class="segment" style="width:${b.percent}%;background:${colors[b.type].main}"></div>`).join('');
 const status=document.getElementById('balanceStatus');status.className='balance-status'+(sum>100?' warn':'');
 status.textContent=data.allocationMode==='blank'?'Choose an allocation mode above to create your first buckets.':Math.abs(sum-100)<.001?'✓ Perfectly balanced. All of your income has a destination.':sum<100?`${(100-sum).toFixed(1)}% remains unallocated (${money(monthlyIncome(selectedMonth())*(100-sum)/100)}).`:`You're ${(sum-100).toFixed(1)}% over your available income.`;
 document.getElementById('bucketEditor').innerHTML=data.buckets.length?data.buckets.map(b=>`
  <div class="editor-row" style="${b.archived?'opacity:.55':''}">
   <div><b style="font-size:12px">${escapeHTML(b.name)}</b><div class="bucket-type">${escapeHTML(b.type)}${b.archived?' · Archived':''}</div></div>
   <input type="range" min="0" max="100" step=".1" value="${b.percent}" ${b.archived?'disabled':''} oninput="changePercent('${b.id}',this.value)">
   <input type="number" min="0" max="100" step=".1" value="${b.percent}" onchange="changePercent('${b.id}',this.value)">
   <button class="btn small edit-btn" onclick="openBucket('${b.id}')">✎</button>
  </div>`).join(''):'<div class="empty">No categories yet. Choose a preset above, or select Custom and add your first bucket.</div>';
}
function changePercent(bid,value){
 const b=data.buckets.find(x=>x.id===bid);if(!b)return;recordHistory('Allocation changed');b.percent=clamp(value,0,100);save();render();showToast('Allocation updated.',true);
}
function rebalance(){
 const active=data.buckets.filter(b=>!b.archived);if(!active.length){showToast('Add a bucket first.');return}
 const total=active.reduce((s,b)=>s+b.percent,0),delta=100-total;
 if(Math.abs(delta)<.001){showToast('Already balanced!');return}
 const recipients=delta>0?active:active.filter(b=>b.percent>0);
 if(!recipients.length){showToast('No allocation can be reduced.');return}
 recordHistory('Allocations rebalanced');
 // Spread the delta, then round to tenths; put any rounding remainder on the last eligible bucket.
 const each=delta/recipients.length;
 recipients.forEach(b=>b.percent=clamp(Math.round((b.percent+each)*10)/10,0,100));
 let remainder=Math.round((100-active.reduce((s,b)=>s+b.percent,0))*10)/10;
 for(let i=recipients.length-1;i>=0&&Math.abs(remainder)>=.1;i--){
  const b=recipients[i],change=remainder>0?Math.min(remainder,100-b.percent):Math.max(remainder,-b.percent);
  b.percent=Math.round((b.percent+change)*10)/10;remainder=Math.round((remainder-change)*10)/10;
 }
 save();render();showToast('Allocations balanced to 0.1%.',true);
}
function openBucket(bid){
 const b=data.buckets.find(x=>x.id===bid);
 document.getElementById('bucketForm').reset();document.getElementById('bucketId').value=b?.id||'';
 document.getElementById('bucketModalTitle').textContent=b?'Edit bucket':'Create bucket';
 document.getElementById('bucketModalSubtitle').textContent=b?'Update its details, allocation, or status.':'Give your money a destination.';
 document.getElementById('bucketName').value=b?.name||'';document.getElementById('bucketType').value=b?.type||'Spending';
 document.getElementById('bucketPercent').value=b?.percent??10;document.getElementById('bucketTarget').value=b?.target||'';
 document.getElementById('bucketDate').value=b?.targetDate||'';document.getElementById('bucketOpening').value=b?.opening||0;
 document.getElementById('archiveRow').style.display=b?'flex':'none';document.getElementById('bucketHistoryActions').style.display=b?'block':'none';
 document.getElementById('bucketArchived').checked=!!b?.archived;document.getElementById('deleteHistory').checked=false;openModal('bucketModal');
}
function saveBucket(e){
 e.preventDefault();const bid=document.getElementById('bucketId').value,b=data.buckets.find(x=>x.id===bid);
 const vals={name:document.getElementById('bucketName').value.trim(),type:document.getElementById('bucketType').value,
  percent:clamp(document.getElementById('bucketPercent').value,0,100),target:clamp(document.getElementById('bucketTarget').value,0,1e12),
  targetDate:document.getElementById('bucketDate').value,opening:clamp(document.getElementById('bucketOpening').value,0,1e12),
  archived:document.getElementById('bucketArchived').checked};
 if(!vals.name)return;
 recordHistory(b?'Bucket edited':'Bucket created');
 if(b)Object.assign(b,vals);else data.buckets.push({id:id(),...vals,completed:false});
 save();closeModal('bucketModal');render();showToast(b?'Bucket updated.':'Bucket created.',true);
}
function openReallocateFromEditor(){
 const sourceId=document.getElementById('bucketId').value;if(!sourceId)return;
 closeModal('bucketModal');openReallocate(sourceId);
}
function openReallocate(sourceId){
 const b=data.buckets.find(x=>x.id===sourceId);if(!b)return;
 const options=data.buckets.filter(x=>x.id!==sourceId&&!x.archived);
 if(!options.length){showToast('Create another active bucket first.');return}
 document.getElementById('reallocateDescription').textContent=`Move ${b.percent.toFixed(1)}% from ${b.name} to another bucket.`;
 document.getElementById('reallocateTarget').innerHTML=options.map(x=>`<option value="${x.id}">${escapeHTML(x.name)}</option>`).join('');
 document.getElementById('reallocateModal').dataset.source=sourceId;openModal('reallocateModal');
}
function confirmReallocation(){
 const source=data.buckets.find(b=>b.id===document.getElementById('reallocateModal').dataset.source);
 const dest=data.buckets.find(b=>b.id===document.getElementById('reallocateTarget').value);
 if(!source||!dest)return;recordHistory('Allocation reallocated');dest.percent=Math.round((dest.percent+source.percent)*10)/10;source.percent=0;
 closeModal('reallocateModal');save();render();showToast('Allocation moved successfully.',true);
}
function zeroBucket(){
 const bid=document.getElementById('bucketId').value,b=data.buckets.find(x=>x.id===bid);if(!b)return;
 const bal=bucketBalanceAt(b,selectedMonth());
 if(Math.abs(bal)<0.005){showToast('This bucket is already at zero.');return}
 recordHistory('Bucket balance zeroed');
 // Record an explicit adjustment so the historical ledger remains intact.
 if(bal>0)data.transactions.push({id:id(),date:today(),type:'Expense',bucket:bid,to:'',note:'Balance zero-out adjustment',amount:bal});
 else data.transactions.push({id:id(),date:today(),type:'Income',bucket:bid,to:'',note:'Balance zero-out adjustment',amount:-bal});
 data.selectedMonth=monthNow();save();closeModal('bucketModal');render();showToast('Zero-out adjustment recorded; history kept.',true);
}
function deleteBucket(){
 const bid=document.getElementById('bucketId').value,b=data.buckets.find(x=>x.id===bid);if(!b)return;
 recordHistory('Bucket deleted / archived');const hasHistory=data.transactions.some(t=>t.bucket===bid||t.to===bid);
 const deleteHistory=document.getElementById('deleteHistory').checked;
 if(hasHistory&&!deleteHistory){
  b.archived=true;b.percent=0;save();closeModal('bucketModal');render();showToast('Bucket archived; transaction history kept.',true);return;
 }
 if(deleteHistory)data.transactions=data.transactions.filter(t=>t.bucket!==bid&&t.to!==bid);
 data.buckets=data.buckets.filter(x=>x.id!==bid);save();closeModal('bucketModal');render();showToast('Bucket deleted.',true);
}
function openTransaction(){
 document.getElementById('transactionForm').reset();document.getElementById('txDate').value=today();fillBucketSelects();updateTransactionFields();openModal('transactionModal');
 setTimeout(()=>document.getElementById('txAmount').focus(),80);
}
function fillBucketSelects(){
 const active=data.buckets.filter(b=>!b.archived);
 const options=active.map(b=>`<option value="${b.id}">${escapeHTML(b.name)}</option>`).join('');
 document.getElementById('txBucket').innerHTML='<option value="">Select bucket</option>'+options;
 document.getElementById('txTo').innerHTML='<option value="">Select destination</option>'+options;
}
function updateTransactionFields(){
 const type=document.getElementById('txType').value;
 document.getElementById('fromField').querySelector('label').textContent=type==='Transfer'?'Transfer from':type==='Income'?'Route income to (optional)':'Bucket / Category';
 document.getElementById('toField').style.display=type==='Transfer'?'flex':'none';
}
function saveTransaction(e){
 e.preventDefault();const type=document.getElementById('txType').value,amount=clamp(document.getElementById('txAmount').value,.01,1e12);
 const bucket=document.getElementById('txBucket').value,to=document.getElementById('txTo').value;
 if(!amount||!document.getElementById('txDate').value){showToast('Enter a valid amount and date.');return}
 if(type==='Expense'&&!bucket){showToast('Choose a bucket for this expense.');return}
 if(type==='Transfer'&&(!bucket||!to||bucket===to)){showToast('Choose two different buckets.');return}
 if(type==='Income'&&bucket&&!data.buckets.some(b=>b.id===bucket&&!b.archived)){showToast('Choose an active income destination.');return}
 const t={id:id(),date:document.getElementById('txDate').value,type,bucket:type==='Income'?(bucket||''):bucket,to:type==='Transfer'?to:'',
  note:document.getElementById('txNote').value.trim(),amount};
 recordHistory('Transaction added');
 data.transactions.push(t);data.selectedMonth=t.date.slice(0,7);save();closeModal('transactionModal');render();showToast('Entry saved. Balances updated.');checkGoals();
}
function deleteTransaction(tid){
 if(!data.transactions.some(t=>t.id===tid))return;
 recordHistory('Transaction deleted');data.transactions=data.transactions.filter(t=>t.id!==tid);save();render();showToast('Transaction deleted.',true);
}
function checkGoals(){
 const done=data.buckets.find(b=>{
  if(b.archived||b.type!=='Sinking Fund'||b.completed)return false;
  const goal=Number(b.target)||0;
  if(goal<=0)return false;
  // A milestone requires real money credited to the bucket. Opening balances
  // alone (or merely editing a target) must never trigger a celebration.
  const credited=data.transactions.reduce((sum,t)=>{
   if(t.bucket===b.id&&t.type==='Income')return sum+Number(t.amount||0);
   if(t.to===b.id&&t.type==='Transfer')return sum+Number(t.amount||0);
   return sum;
  },0);
  const bal=bucketBalanceAt(b,selectedMonth());
  return credited>0&&bal>=goal;
 });
 if(!done)return;
 done.completed=true;pendingGoal=done.id;save();
 document.getElementById('celebrateTitle').textContent=done.name+' complete!';
 document.getElementById('celebrateText').textContent=`You've reached ${money(done.target)}. What would you like to do with its ${done.percent.toFixed(1)}% allocation?`;
 document.getElementById('celebration').classList.add('open');
}
function closeCelebration(){document.getElementById('celebration').classList.remove('open');pendingGoal=null}
function celebrationNext(){
 const goalId=pendingGoal;closeCelebration();
 if(goalId&&data.buckets.some(b=>b.id===goalId&&!b.archived))openReallocate(goalId);
}
function openIncome(){
 document.getElementById('incomeBase').value=data.baseIncome;document.getElementById('incomeSide').value=data.sideIncome;document.getElementById('incomeBonus').value=data.bonus;openModal('incomeModal');
}
function saveIncome(e){e.preventDefault();recordHistory('Income settings changed');data.baseIncome=clamp(document.getElementById('incomeBase').value,0,1e12);data.sideIncome=clamp(document.getElementById('incomeSide').value,0,1e12);data.bonus=clamp(document.getElementById('incomeBonus').value,0,1e12);save();closeModal('incomeModal');render();showToast('Income settings updated.')}
function setSelectedMonth(m){if(!validMonth(m))return;data.selectedMonth=m;save();render()}
function setMode(mode){if(!['actual','projected'].includes(mode))return;data.mode=mode;save();render();showToast(mode==='projected'?'Viewing forecasts, not actual balances.':'Back to actual financial records.')}
function setScenario(s){
 if(!['conservative','moderate','optimistic'].includes(s))return;data.scenario=s;
 document.getElementById('growthRate').value=data.growth[s];
 document.querySelectorAll('.scenario').forEach(el=>el.classList.toggle('active',el.dataset.scenario===s));
 save();updateProjection();
}
function updateProjection(){
 const rate=clamp(document.getElementById('growthRate').value,0,20),years=clamp(document.getElementById('years').value,1,40),salary=clamp(document.getElementById('salaryGrowth').value,0,20);
 data.growth[data.scenario]=rate;data.projectionYears=years;data.projectionSalaryGrowth=salary;
 data.projectionScope=document.getElementById('projectionScope').value;
 document.getElementById('rateValue').textContent=rate.toFixed(1)+'%';document.getElementById('yearValue').textContent=years+' years';document.getElementById('salaryValue').textContent=salary.toFixed(1)+'%';
 document.querySelectorAll('.scenario').forEach(el=>el.classList.toggle('active',el.dataset.scenario===data.scenario));
 document.getElementById('conRate').textContent=data.growth.conservative.toFixed(1)+'%';document.getElementById('modRate').textContent=data.growth.moderate.toFixed(1)+'%';document.getElementById('optRate').textContent=data.growth.optimistic.toFixed(1)+'%';
 const month=selectedMonth();
 const included=data.buckets.filter(b=>data.projectionScope==='all'||b.type!=='Spending');
 const start=included.reduce((s,b)=>s+Math.max(0,bucketBalanceAt(b,month)),0);
 const investmentBuckets=included.filter(b=>b.type==='Long-Term Investing');
 const recurringIncome=data.baseIncome+data.sideIncome+data.bonus;
 const baseMonthlyContribution=investmentBuckets.reduce((s,b)=>s+recurringIncome*b.percent/100,0);
 const initialInvested=investmentBuckets.reduce((s,b)=>s+Math.max(0,bucketBalanceAt(b,month)),0);
 const nonInvestingStart=start-initialInvested;
 const series=[{year:0,value:start,contributions:start}];let investedValue=initialInvested,investmentContributions=0;
 for(let y=1;y<=years;y++){
  const monthlyContribution=baseMonthlyContribution*Math.pow(1+salary/100,y-1);
  for(let m=0;m<12;m++){investedValue=investedValue*(1+rate/1200)+monthlyContribution;investmentContributions+=monthlyContribution}
  series.push({year:y,value:nonInvestingStart+investedValue,contributions:start+investmentContributions});
 }
 const final=series[series.length-1].value,contrib=series[series.length-1].contributions;
 document.getElementById('projectionStart').textContent=money(start);document.getElementById('projectionEnd').textContent=money(final);
 document.getElementById('projectionContributions').textContent=money(contrib-start);document.getElementById('projectionGrowth').textContent=money(final-contrib);
 document.getElementById('projectionPeriod').textContent='Over '+years+' years';
 save();drawChart(series);
}
function drawProjectionFromState(){
 if(currentView!=='dashboard'||data.mode!=='projected')return;
 drawChart(lastProjectionSeries);
}
let lastProjectionSeries=[];
function drawChart(series){
 lastProjectionSeries=series;
 const canvas=document.getElementById('projectionChart'),rect=canvas.getBoundingClientRect();if(!rect.width)return;
 const ratio=window.devicePixelRatio||1;canvas.width=rect.width*ratio;canvas.height=230*ratio;
 const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
 const w=rect.width,h=230,p={l:12,r:12,t:16,b:28},max=Math.max(1,...series.map(x=>x.value))*1.12;
 const x=i=>p.l+(w-p.l-p.r)*i/(series.length-1||1),y=v=>h-p.b-(h-p.t-p.b)*v/max;
 const style=getComputedStyle(document.documentElement),grid=style.getPropertyValue('--chart-grid').trim(),label=style.getPropertyValue('--chart-label').trim();
 ctx.font='10px DM Sans';ctx.strokeStyle=grid;ctx.fillStyle=label;ctx.lineWidth=1;
 for(let i=0;i<5;i++){const yy=p.t+(h-p.t-p.b)*i/4;ctx.beginPath();ctx.moveTo(p.l,yy);ctx.lineTo(w-p.r,yy);ctx.stroke();ctx.fillText(money(max*(1-i/4)),p.l+3,yy-4)}
 ctx.beginPath();series.forEach((d,i)=>i?ctx.lineTo(x(i),y(d.value)):ctx.moveTo(x(i),y(d.value)));ctx.lineTo(x(series.length-1),h-p.b);ctx.lineTo(x(0),h-p.b);ctx.closePath();ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--blue-bg').trim()||'rgba(120,153,188,.12)';ctx.globalAlpha=.65;ctx.fill();ctx.globalAlpha=1;
 ctx.beginPath();series.forEach((d,i)=>i?ctx.lineTo(x(i),y(d.value)):ctx.moveTo(x(i),y(d.value)));ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--blue').trim()||'#7899bc';ctx.lineWidth=2.5;ctx.stroke();
 ctx.beginPath();series.forEach((d,i)=>i?ctx.lineTo(x(i),y(d.contributions)):ctx.moveTo(x(i),y(d.contributions)));ctx.strokeStyle='#b9c6d4';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.stroke();ctx.setLineDash([]);
 series.forEach((d,i)=>{if(i===0||i===series.length-1||i%Math.ceil(series.length/5)===0){ctx.fillStyle=label;ctx.fillText(d.year+'y',x(i)-7,h-8)}});
}
let viewHistory=[];
function navigate(view,track=true){
 if(!['dashboard','buckets','settings'].includes(view))return;
 const changed=view!==currentView;
 if(track&&changed)viewHistory.push(currentView);
 currentView=view;
 const ids=['actualView','projectedView','bucketsView','settingsView'];ids.forEach(id=>document.getElementById(id).classList.remove('active'));
 if(view==='dashboard')document.getElementById(data.mode==='actual'?'actualView':'projectedView').classList.add('active');
 else document.getElementById(view+'View').classList.add('active');
 document.getElementById('pageTitle').textContent=({dashboard:'Financial overview',buckets:'Your buckets',settings:'Settings'})[view]||'Financial overview';
 document.getElementById('dashboardActions').style.display=view==='dashboard'?'flex':'none';
 document.querySelectorAll('.mobile-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 const back=document.getElementById('backButton');if(back)back.style.display=viewHistory.length?'inline-flex':'none';
 if(track&&changed){try{history.pushState({formaView:view},'','#'+view)}catch(e){}}
 window.scrollTo({top:0,behavior:'smooth'});
 if(view==='dashboard'&&data.mode==='projected')requestAnimationFrame(drawProjectionFromState);
}
function goBack(){
 const previous=viewHistory.pop()||'dashboard';
 navigate(previous,false);
 const back=document.getElementById('backButton');if(back)back.style.display=viewHistory.length?'inline-flex':'none';
 try{history.replaceState({formaView:previous},'','#'+previous)}catch(e){}
}

function toggleRollover(v){data.rollover=!!v;save();render();showToast(v?'Spending rollover enabled.':'Spending rollover disabled.')}
function changeCurrency(v){if(!CURRENCY.includes(v))return;data.currency=v;save();render();showToast('Currency display updated.')}
function saveProfile(){
 recordHistory('Profile updated');
 const nm=safeText(document.getElementById('profileName').value.trim(),40);
 data.profile.name=nm;
 data.profile.label='Your money, your direction.';
 const rawInit=document.getElementById('profileInitials').value.trim();
 data.profile.initials=safeText(rawInit||(nm?nm[0]:'F'),3).toUpperCase();
 save();render();showToast('Profile updated.');
}
function exportData(){
 data.lastExported=new Date().toISOString();data.schemaVersion=SCHEMA_VERSION;save();
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 const now=new Date(),stamp=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');a.href=url;a.download='forma-backup-'+stamp+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);updateDataStatus();showToast('Backup exported.');
}
function importData(e){
 const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();
 reader.onload=()=>{try{const parsed=JSON.parse(reader.result);if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('Invalid object');
  if(parsed.schemaVersion!=null&&(!Number.isInteger(Number(parsed.schemaVersion))||Number(parsed.schemaVersion)>SCHEMA_VERSION))throw Error('Unsupported schema');
  const next=sanitizeData(parsed);next.history=data.history||[];data=next;save();render();navigate('dashboard',false);showToast('Backup imported and validated.');
 }catch(err){showToast('Import failed: invalid or unsupported backup.')}};
 reader.readAsText(file);e.target.value='';
}
function loadSampleData(){
 recordHistory('Loaded sample data');
 const keepHistory=data.history||[];
 data=sanitizeData(demoSample);data.allocationMode='custom';data.history=keepHistory;
 save();render();navigate('dashboard');showToast('Sample data loaded. You can clear it any time.',true);
}
function resetData(){
 recordHistory('Data reset');const keepHistory=data.history,preferences={currency:data.currency,theme:data.theme,profile:{...data.profile}};data=structuredClone(sample);data.currency=preferences.currency;data.theme=preferences.theme;data.profile=preferences.profile;data.history=keepHistory;save();currentView='dashboard';render();navigate('dashboard');showToast('All data cleared. Your Forma is a blank slate.',true);
}
document.getElementById('growthRate').addEventListener('input',()=>{
 const v=clamp(document.getElementById('growthRate').value,0,20);data.growth[data.scenario]=v;document.getElementById('rateValue').textContent=v.toFixed(1)+'%';save();updateProjection();
});
document.getElementById('years').value=data.projectionYears;
document.getElementById('salaryGrowth').value=data.projectionSalaryGrowth;
document.getElementById('projectionScope').value=data.projectionScope;
document.getElementById('growthRate').value=data.growth[data.scenario];
window.addEventListener('resize',()=>{if(data.mode==='projected')requestAnimationFrame(drawProjectionFromState)});
window.addEventListener('popstate',e=>{
 const view=e.state?.formaView||location.hash.replace('#','')||'dashboard';
 viewHistory.pop();navigate(view,false);
});
document.addEventListener('keydown',e=>{
 const tag=(e.target?.tagName||'').toLowerCase(),editable=e.target?.isContentEditable;
 const typing=editable||['input','textarea','select'].includes(tag);
 if(e.key==='Escape'){
  const celebration=document.getElementById('celebration');
  if(celebration.classList.contains('open'))closeCelebration();
  document.querySelectorAll('.modal-backdrop.open').forEach(x=>x.classList.remove('open'));
  return;
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!typing){
  e.preventDefault();if(e.shiftKey)redoLatest();else undoLatest();return;
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'&&!typing){e.preventDefault();redoLatest();}
});
render();navigate('dashboard',false);
