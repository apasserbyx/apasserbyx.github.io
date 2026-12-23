'use strict';
(() => {
 const $=id=>document.getElementById(id), rows=[], seen=new Set(), byTitle=new Set();
 if(!$('date-picker')||!$('content-type')){if($('sync'))$('sync').textContent='页面缓存版本不一致，请刷新页面后再查看。';return;}
 let view='all', limit=18, current=[], availableFeed=null, stars=new Set(), dateMode='today', selectedDate='';
 try {const old=JSON.parse(localStorage.getItem('stars')||'[]'); if(Array.isArray(old)) stars=new Set(old.filter(v=>typeof v==='string'));} catch {}
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const normalize=s=>String(s??'').replace(/[\s\u3000]+/g,'').toLowerCase();
 function safeURL(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
 function isAggregate(url){try{return /(^|\.)(news\.google\.com|bing\.com)$/.test(new URL(url).hostname)||/google\.com\/search/.test(url);}catch{return true;}}
 function usableSummary(s){return typeof s==='string'&&s.trim().length>0&&!/^(暂无|自动收录|标题导读|标题线索|待核|待补|暂未|无摘要)/.test(s.trim());}
 function add(raw, curated=false, info={}){
  if(!Array.isArray(raw)||raw.length<8||!raw.slice(0,8).every(x=>typeof x==='string')) return;
  const [domain,claim,date,title,summary,idea,source,url]=raw;
  const href=safeURL(url); if(!href||!title.trim()||!source.trim())return;
  if(seen.has(href)||byTitle.has(normalize(title))){
    if(!curated){
      const existing=rows.find(r=>r.href===href);
      if(existing&&existing.curated){existing.info=info;if(info.link_status==='direct_verified'&&!isAggregate(url)){existing.verified=true;existing.link=info.link_status;}}
    }
    return;
  }
  seen.add(href); byTitle.add(normalize(title));
  const link=curated?(isAggregate(url)?'aggregator':'publisher_unverified'):(info.link_status|| (isAggregate(url)?'aggregator':'unknown'));
  const verified=link==='direct_verified'&&!isAggregate(url);
  const editorial=info.summary_status==='reviewed_summary'||info.summary_origin==='editorial';
  const text=(curated||info.summary_status==='source_excerpt'||editorial)&&usableSummary(summary)?summary.trim():null;
  rows.push({raw:raw.slice(0,8),domain,claim,date,title,summary:text,idea:curated?idea:null,source,href,key:url,curated,link,verified,info,editorial});
 }
 for(const r of FINFIRST_SEED)add(r,true);
 const datePattern=/^\d{4}-\d{2}-\d{2}$/;
 function validDate(s){if(typeof s!=='string'||!datePattern.test(s))return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;}
 function day(n=0){return new Date(Date.now()+8*3600000-n*86400000).toISOString().slice(0,10);}
 function shift(d,n){return new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}
 function pubDate(r){const info=r.info||{};if(info.date_status==='confirmed'&&info.date_kind==='publication'&&validDate(info.publication_date))return info.publication_date; return null;}
 function contentType(r){const info=r.info||{};return info.policy_evidence&&['policy_document','policy_explainer','policy_related_report'].includes(info.content_type)?info.content_type:'case_report';}
 function contentLabel(r){return ({policy_document:'政策原文',policy_explainer:'政策解读',policy_related_report:'政策相关报道',case_report:'案例与报道'})[contentType(r)];}
 function countDays(n){const from=day(n-1),to=day();return rows.filter(r=>{const p=pubDate(r);return p&&p>=from&&p<=to;}).length;}
 const singleMode=()=>['single','today','yesterday'].includes(dateMode);
 function dateMatches(r){const p=pubDate(r);if(singleMode())return p===selectedDate;if(dateMode==='week')return !!p&&p>=day(6)&&p<=day();if(dateMode==='unknown')return !p;return true;}
 function dateText(){return singleMode()?selectedDate+' 发布':dateMode==='week'?'近7天发布日期':dateMode==='unknown'?'日期待核':'全部日期';}
 function drawDate(){
  const today=day(),yesterday=day(1);
  for(const [key,on] of Object.entries({today:dateMode==='today',yesterday:dateMode==='yesterday',week:dateMode==='week',all:dateMode==='all',unknown:dateMode==='unknown'}))$('date-'+key).setAttribute('aria-pressed',String(on));
  $('date-picker').value=selectedDate||today;$('date-picker').max=today;
  $('date-prev').disabled=!singleMode();$('date-next').disabled=!singleMode()||selectedDate>=today;
  $('date-hint').textContent=singleMode()?'正在查看 '+selectedDate+' 已确认发布内容（北京时间）；不混入旧报道或待核日期。':dateMode==='unknown'?'此处包含日期未确认、仅年份或非发布日期记录，不能视为当日新增。':dateMode==='week'?'近7天仅统计确认发布日期，不含日期待核。':'全部日期（含待核记录）；具体日期和来源精度见各条卡片。';
 }
 function updateURL(){
   try{const u=new URL(location.href);u.searchParams.set('date',dateMode==='single'?selectedDate:dateMode);const type=$('content-type').value;type?u.searchParams.set('kind',type):u.searchParams.delete('kind');history.replaceState(null,'',u.href);}catch{}
 }
 function setDate(mode,date=day(),refresh=true){
   dateMode=mode;selectedDate=mode==='today'?day():mode==='yesterday'?day(1):validDate(date)&&date<=day()?date:day();limit=18;drawDate();updateURL();if(refresh)render();
 }
 function refreshRollingDate(){if(dateMode==='today'||dateMode==='yesterday'){const now=day(dateMode==='today'?0:1);if(now!==selectedDate)setDate(dateMode,now);}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshRollingDate();});
 setInterval(refreshRollingDate,30000);
 function label(r){if(r.curated)return r.verified?['精选 · 链接已核','ok']:['精选 / 原资料',''];if(r.verified&&r.summary)return [r.editorial?'已核链接 · 据来源整理':'已核链接 · 来源摘录','ok'];if(r.verified)return ['已核链接 · 缺简介','pending'];if(r.link==='publisher_unverified')return ['发布者链接 · 待核','pending'];if(r.link==='aggregator'||isAggregate(r.href))return ['聚合线索 · 待核','pending'];return ['待核链接','pending'];}
 function setView(v){view=v;limit=18; for(const key of ['all','curated','favorites'])$('view-'+key).setAttribute('aria-pressed',String(key===v)); render();}
 function resetFilters(allDates=false){$('q').value='';$('content-type').value='';$('domain').value='';$('kind').value='';$('quality').value='';limit=18;if(allDates)setDate('all',day(),false);else updateURL();}
 function matches(r){const q=normalize($('q').value), pdate=pubDate(r), type=$('content-type').value, actualType=contentType(r), domain=$('domain').value, kind=$('kind').value, quality=$('quality').value;
   if(view==='curated'&&!r.curated||view==='favorites'&&!stars.has(r.key)&&!stars.has(r.href))return false;
   if(!dateMatches(r))return false;
   if(type==='policy'&&actualType==='case_report')return false;
   if(type==='policy_explainer'&&!['policy_explainer','policy_related_report'].includes(actualType))return false;
   if(type&&type!=='policy'&&type!=='policy_explainer'&&actualType!==type)return false;
   if(domain&&r.domain!==domain)return false;
   if(kind==='first'&&!/首创|首单|首例|首笔|首个|首家|首次|首批|率先|填补空白/.test(r.claim+' '+r.title))return false;
   if(kind==='pilot'&&!/试点|先行先试/.test(r.claim+' '+r.title))return false;
   if(quality==='verified'&&!(r.verified&&r.summary))return false;
   if(quality==='manual'&&!r.curated)return false;
   if(quality==='direct'&&!(r.verified||r.link==='publisher_unverified'))return false;
   if(quality==='pending'&&(r.curated||r.verified&&r.summary))return false;
   return !q||normalize([r.title,r.domain,r.source,r.claim,r.summary,r.idea].join(' ')).includes(q);
 }
 const isFavorite=r=>stars.has(r.key)||stars.has(r.href);
 function showCounts(){
  $('today-count').textContent=countDays(1);$('week-count').textContent=countDays(7);$('all-count').textContent=rows.length;
  $('verified-count').textContent=rows.filter(r=>r.curated).length+' 条精选 / '+rows.filter(r=>r.verified&&r.summary&&!r.curated).length+' 条已核链接＋简介';
  $('source-count').textContent=new Set(rows.map(r=>normalize(r.source))).size;
  $('favorite-count').textContent=rows.filter(isFavorite).length;
 }
 function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
 function caseCard(r){
  const card=el('article',null,'case'+(r.curated?' curated':'')), info=el('div',null,'card-meta'), group=el('div');
  const [tag,style]=label(r);
  group.append(el('span',r.claim,'badge'),el('span',tag,'badge '+style),el('span',contentLabel(r),'badge'),el('span',r.domain+' · '+(pubDate(r)?pubDate(r)+' 发布':(r.date||'日期未知')+'（日期待核）'),'meta'));
  const star=button(isFavorite(r)?'★ 已收藏':'☆ 收藏',()=>{if(isFavorite(r)){stars.delete(r.key);stars.delete(r.href);}else stars.add(r.key);try{localStorage.setItem('stars',JSON.stringify([...stars]));}catch{star.title='浏览器禁止保存，收藏仅本次有效';}
   if(view==='favorites')render();else{star.textContent=isFavorite(r)?'★ 已收藏':'☆ 收藏';star.setAttribute('aria-pressed',String(isFavorite(r)));showCounts();}
  },'star');star.setAttribute('aria-pressed',String(isFavorite(r)));star.setAttribute('aria-label','收藏：'+r.title);
  info.append(group,star);card.append(info,el('h3',r.title));
  if(r.summary){card.append(el('div',r.curated?'精选简介':r.editorial?'据来源整理':'来源摘录（非 AI 摘要）','meta'),el('p',r.summary));}else card.append(el('p','暂无可用来源正文摘录，请前往报道链接核对详情。','meta'));
  if(contentType(r)!=='case_report'){
   if(contentType(r)==='policy_document'){
     const issued=r.info.document_date||r.info.document_issued_date||r.info.issued_date;
     card.append(el('p',(validDate(issued)?'文件印发日期（落款）：'+issued+'。':'文件印发日期：未获得明确记录。')+' 按日筛选取网页发布日期，不取文件印发日。','meta'));
   }else card.append(el('p','这是一篇政策相关报道或解读，不是政策文件原文。','meta'));
  }
  if(validDate(r.info.updated_date))card.append(el('p','来源标明更新日期：'+r.info.updated_date,'meta'));
  if(r.idea){const d=el('details'),s=el('summary','借鉴思路（研究问题）');d.append(s,el('p',r.idea));card.append(d);}
  const actions=el('div',null,'card-actions');
  const cite=el('span',r.source,'meta');
  if(typeof r.info.checked_at==='string')cite.title='链接核验：'+r.info.checked_at;
  actions.append(cite);
  if(r.verified&&typeof r.info.checked_at==='string')card.append(el('p','链接核验：'+r.info.checked_at,'meta'));
  const a=el('a',r.verified?'查看已核来源 ↗':r.link==='aggregator'||isAggregate(r.href)?'查看聚合报道 ↗':r.curated?'查看来源 ↗':'查看待核报道 ↗');a.href=r.href;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);
  if(r.summary)actions.append(button('复制简介',async ev=>{const copyBtn=ev.currentTarget;try{await navigator.clipboard.writeText(r.title+'\n'+r.summary+'\n来源：'+r.source+'\n'+r.href);copyBtn.textContent='已复制';}catch{alert('当前浏览器不允许自动复制，请直接选择文字。');}}));
  card.append(actions);return card;
 }
 function render(){
  buildPicks();buildTopics();
  current=rows.filter(matches).sort((a,b)=>($('sort').value==='curated'?Number(b.curated)-Number(a.curated):0)||(pubDate(b)||'').localeCompare(pubDate(a)||'')||b.date.localeCompare(a.date)||Number(b.curated)-Number(a.curated));
  $('count').textContent=dateText()+' · 共 '+current.length+' 条'+(current.length>limit?' · 已显示 '+limit+' 条':'')+'（案例与候选报道）';
  $('list').replaceChildren(...current.slice(0,limit).map(caseCard));
  if(!current.length){const box=el('div',singleMode()?'暂无 '+selectedDate+' 已确认发布且匹配当前筛选的内容。不会自动展示旧日线索。':'暂无匹配案例。','empty');box.append(el('br'),button('清除筛选',()=>{resetFilters();setView('all');}));if(dateMode!=='all')box.append(button('查看全部日期',()=>{resetFilters(true);setView('all');}));$('list').append(box);}
  $('download').disabled=!current.length;$('load-more').hidden=current.length<=limit;showCounts();
 }
 for(const id of ['q','content-type','domain','kind','quality','sort'])$(id).addEventListener(id==='q'?'input':'change',()=>{limit=18;if(id==='content-type')updateURL();render();});
 for(const v of ['all','curated','favorites'])$('view-'+v).addEventListener('click',()=>setView(v));
 $('date-today').addEventListener('click',()=>setDate('today'));
 $('date-yesterday').addEventListener('click',()=>setDate('yesterday'));
 for(const [id,mode] of [['week','week'],['all','all'],['unknown','unknown']])$('date-'+id).addEventListener('click',()=>setDate(mode));
 $('date-prev').addEventListener('click',()=>setDate('single',shift(selectedDate,-1)));
 $('date-next').addEventListener('click',()=>setDate('single',shift(selectedDate,1)));
 $('date-picker').addEventListener('change',()=>{if(validDate($('date-picker').value)&&$('date-picker').value<=day())setDate('single',$('date-picker').value);else drawDate();});
 $('date-share').addEventListener('click',async()=>{updateURL();const note=$('share-status');note.hidden=false;try{const link=new URL(location.href);if(singleMode())link.searchParams.set('date',selectedDate);await navigator.clipboard.writeText(link.href);note.textContent='已复制发布日期与内容类型链接。';}catch{const link=new URL(location.href);if(singleMode())link.searchParams.set('date',selectedDate);note.textContent='可复制此链接：'+link.href;}});
 const params=new URLSearchParams(location.search), initialKind=params.get('kind'), initialDate=params.get('date');
 if(['policy','policy_document','policy_explainer','case_report'].includes(initialKind))$('content-type').value=initialKind;
 if(['all','week','unknown','today','yesterday'].includes(initialDate))setDate(initialDate,day(),false);
 else if(validDate(initialDate)&&initialDate<=day())setDate('single',initialDate,false);else setDate('today',day(),false);

 $('favorites-nav').addEventListener('click',()=>{resetFilters(true);setView('favorites');$('library').scrollIntoView();});
 $('load-more').addEventListener('click',()=>{limit+=18;render();});
 const topics=['绿色金融','数字金融','科技金融','财政改革','科创债','巨灾保险','试点','全国首单'];
 function buildPicks(){
   const picks=rows.filter(r=>dateMatches(r)&&(r.curated||r.verified&&r.summary)).sort((a,b)=>Number(b.verified&&!!b.summary)-Number(a.verified&&!!a.summary)||b.date.localeCompare(a.date)).slice(0,4);
   $('picks').replaceChildren(...picks.map(r=>{const b=button(r.title,()=>{$('q').value=r.title;$('domain').value='';$('kind').value='';$('quality').value='';$('content-type').value='';updateURL();setView('all');$('library').scrollIntoView();},'pick');b.append(el('small',(pubDate(r)||'日期待核')+' · '+r.source));return b;}));
   if(!picks.length)$('picks').append(el('p',singleMode()?'该日暂无已核来源简介或精选案例。':'当前日期范围暂无可读精选。','note'));
 }
 function buildTopics(){
   $('topic-list').replaceChildren(...topics.map(topic=>{const count=rows.filter(r=>dateMatches(r)&&[r.title,r.claim,r.summary,r.domain].some(s=>String(s??'').includes(topic))).length;
    const b=button(topic,()=>{$('q').value=topic;$('domain').value='';$('kind').value='';$('quality').value='';$('content-type').value='';updateURL();setView('all');$('library').scrollIntoView();},'topic');b.append(el('span',count+' 条'));return b;}));
 }
 function buildSidebar(feed){
   buildPicks();buildTopics();
   const sources=Array.isArray(feed?.sources)?feed.sources:[];
   $('source-status').textContent=sources.length?'采集登记来源 '+sources.length+' 项 · 逐项显示状态':feed?'检索索引 '+(Number.isFinite(feed.feeds)?feed.feeds:0)+' 组成功 · 未登记单源状态':'仅保留精选案例，暂未获取自动索引。';
   $('source-list').replaceChildren(...sources.filter(s=>s&&typeof s.name==='string').map(s=>el('p',[s.name,s.category||'',s.enabled===false?'停用':({publisher_reached:'已读取来源栏目',discovery_reached:'仅检索可达',not_checked:'本轮未查',error:'本轮失败',unknown:'未知'}[s.status]||'未知'),s.checked_at||''].filter(Boolean).join(' · '))));
   if(!sources.length)$('source-list').append(el('p','当前没有逐源状态记录。'));
 }
 $('download').addEventListener('click',()=>{
   const csvCell=value=>{let s=String(value??'');if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
   const head=['领域','口径','日期（索引）','已确认发布日期','内容类型','标题','简介或来源摘录','借鉴思路','来源','链接','质量'];
   const lines=[head,...current.map(r=>[r.domain,r.claim,r.date,pubDate(r)||'',contentLabel(r),r.title,r.summary||'',r.idea||'',r.source,r.href,label(r)[0]])];
   const a=document.createElement('a');const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='首创观察.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 function applyFeed(f,origin){
   if(!f||!Array.isArray(f.rows))throw new Error('Invalid feed');
   availableFeed=f;
   const aliases=f.aliases&&typeof f.aliases==='object'?f.aliases:null;
   if(aliases){let changed=false;for(const old of [...stars]){const replacement=Object.prototype.hasOwnProperty.call(aliases,old)?aliases[old]:null;if(typeof replacement==='string'&&safeURL(replacement)){stars.delete(old);stars.add(replacement);changed=true;}}
    if(changed){try{localStorage.setItem('stars',JSON.stringify([...stars]));}catch{}}
   }
   for(const row of f.rows){const info=(f.quality&&typeof f.quality==='object'&&f.quality[row?.[7]])||{};add(row,false,info);}
   const checked=typeof f.checked==='string'?f.checked:'时间未知';
   $('sync').textContent='索引：'+checked+(origin==='cached'?'（站点备份）':'（北京时间）');
   const state=typeof f.scan?.status==='string'?f.scan.status:'unknown';
   const scanLabel={success:'采集成功',ok:'采集成功',partial:'部分来源失败',partial_success:'部分来源失败',failed:'最新采集失败，保留既有索引',legacy_snapshot:'历史索引（未重新采集）'}[state]||'自动索引（非实时核验）';
   $('sync-detail').textContent=(origin==='cached'?'在线读取失败，展示站点备份 · ':'')+scanLabel+(Number.isFinite(f.scanned)?' · 扫描 '+f.scanned+' 条':'')+'；来源口径不等于事实认定。';
   buildSidebar(f);render();
 }
 async function request(url){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5500);try{const response=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!response.ok)throw new Error('HTTP');const f=await response.json();if(!f||!Array.isArray(f.rows))throw new Error('schema');return f;}finally{clearTimeout(timer);}}
 async function init(){
  const production=location.hostname==='apasserbyx.github.io'&&location.pathname==='/finfirst/';
  if(production){try{applyFeed(await request('https://raw.githubusercontent.com/apasserbyx/apasserbyx.github.io/main/finfirst/feed.json'),'raw');return;}catch{}}
  try{applyFeed(await request('./feed.json'),production?'cached':'local');}catch{
    $('sync').textContent='仅显示精选 · 索引未加载';$('sync-detail').textContent='自动索引暂不可用，请稍后重试；不会以标题生成假简介。';buildSidebar(null);render();
  }
 }
 buildSidebar(null);render();init();
})();
