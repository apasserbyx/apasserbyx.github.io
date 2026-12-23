'use strict';
(() => {
 const $=id=>document.getElementById(id), rows=[], seen=new Set();
 if(!$('date-picker')||!$('content-type')||!$('verified-toggle')||!$('health-overview')||!$('basis-discovery')||!$('event-panel')||!$('report-detail-panel')||!$('detail-index-status')||!$('coverage-status')){if($('sync'))$('sync').textContent='页面缓存版本不一致，请刷新页面后再查看。';return;}
 let view='all', limit=18, current=[], availableFeed=null, stars=new Set(), dateMode='today', selectedDate='', previousQuality='', dateBasis='publication', selectedEvent='', initialEventOpened=false, detailPayload=null, detailRecords=new Map(), detailState='loading', detailOrigin='', selectedReport='', initialReportOpened=false, coverageState='loading', coveragePayload=null, coverageMetrics=null, coverageRecords=new Map(), coverageOrigin='', coverageMetricsState='loading', coverageMetricsOrigin='';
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
  if(seen.has(href)){
    if(!curated){
      const existing=rows.find(r=>r.href===href);
      if(existing&&existing.curated){existing.info=info;if(info.link_status==='direct_verified'&&!isAggregate(url)){existing.verified=true;existing.link=info.link_status;}}
    }
    return;
  }
  seen.add(href);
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
 function firstSeenDate(r){const i=r.info||{};if(i.first_seen_basis!=='observed')return null;if(validDate(i.first_seen_date))return i.first_seen_date;const t=i.first_seen_at;if(typeof t==='string'&&/T.*(?:Z|[+-]\d\d:\d\d)$/.test(t)){const n=Date.parse(t);if(Number.isFinite(n))return new Date(n+8*3600000).toISOString().slice(0,10);}return null;}
 function basisDate(r){return dateBasis==='discovered'?firstSeenDate(r):pubDate(r);}
 function basisLabel(){return dateBasis==='discovered'?'收录时间':'发布日期';}
 function contentType(r){const info=r.info||{};return info.policy_evidence&&['policy_document','policy_explainer','policy_related_report'].includes(info.content_type)?info.content_type:'case_report';}
 function contentLabel(r){return ({policy_document:'政策原文',policy_explainer:'政策解读',policy_related_report:'政策相关报道',case_report:'案例与报道'})[contentType(r)];}
 function countDays(n){const from=day(n-1),to=day();return rows.filter(r=>{const p=pubDate(r);return p&&p>=from&&p<=to;}).length;}
 const singleMode=()=>['single','today','yesterday'].includes(dateMode);
 function dateMatches(r){const p=basisDate(r);if(singleMode())return p===selectedDate;if(dateMode==='week')return !!p&&p>=day(6)&&p<=day();if(dateMode==='unknown')return !p;return true;}
 function dateText(){return singleMode()?selectedDate+(dateBasis==='discovered'?' 收录':' 发布'):dateMode==='week'?'近7天'+basisLabel():dateMode==='unknown'?(dateBasis==='discovered'?'首次收录未知':'日期待核'):'全部'+basisLabel();}
 function drawDate(){
  const today=day(),yesterday=day(1);
  for(const [key,on] of Object.entries({today:dateMode==='today',yesterday:dateMode==='yesterday',week:dateMode==='week',all:dateMode==='all',unknown:dateMode==='unknown'}))$('date-'+key).setAttribute('aria-pressed',String(on));
  $('date-picker').value=selectedDate||today;$('date-picker').max=today;
  $('date-prev').disabled=!singleMode();$('date-next').disabled=!singleMode()||selectedDate>=today;
  $('basis-publication').setAttribute('aria-pressed',String(dateBasis==='publication'));$('basis-discovery').setAttribute('aria-pressed',String(dateBasis==='discovered'));
  $('date-unknown').textContent=dateBasis==='discovered'?'收录未知':'日期待核';
  $('date-hint').textContent=dateBasis==='discovered'?(singleMode()?'正在查看 '+selectedDate+' 首次记录到的报道（北京时间），不是今天发布的报道。':dateMode==='unknown'?'历史首次收录未知的记录集中在此；不算任何一天的新发现。':dateMode==='week'?'近7天首次收录，历史未知不回填。':'全部收录记录，含历史未知。'):'正在按 '+(singleMode()?selectedDate:dateMode==='unknown'?'待核日期':dateMode==='week'?'近7天':'全部日期')+' 浏览确认的发布日期（北京时间）。单日不会混入历史或日期待核。';
  const label=document.querySelector('label[for="date-picker"]');if(label)label.textContent='选'+basisLabel();
  $('date-picker').setAttribute('aria-label','选'+basisLabel());
 }
 function updateURL(){
   try{const u=new URL(location.href);u.searchParams.set('date',dateMode==='single'?selectedDate:dateMode);const type=$('content-type').value;type?u.searchParams.set('kind',type):u.searchParams.delete('kind');dateBasis==='discovered'?u.searchParams.set('by','discovered'):u.searchParams.delete('by');selectedEvent?u.searchParams.set('event',selectedEvent):u.searchParams.delete('event');selectedReport?u.searchParams.set('report',selectedReport):u.searchParams.delete('report');history.replaceState(null,'',u.href);}catch{}
 }
 function setDate(mode,date=day(),refresh=true){
   dateMode=mode;selectedDate=mode==='today'?day():mode==='yesterday'?day(1):validDate(date)&&date<=day()?date:day();limit=18;drawDate();updateURL();if(refresh)render();
 }
 function setBasis(basis){dateBasis=basis==='discovered'?'discovered':'publication';limit=18;drawDate();updateURL();render();}
 function refreshRollingDate(){if(dateMode==='today'||dateMode==='yesterday'){const now=day(dateMode==='today'?0:1);if(now!==selectedDate)setDate(dateMode,now);}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshRollingDate();});
 setInterval(refreshRollingDate,30000);
 const isReadable=r=>!!(r.verified&&r.summary);
 function label(r){if(isReadable(r))return [r.curated?'可读 · 精选简介':r.editorial?'可读 · 据来源整理':'可读 · 来源摘录','ok'];if(r.verified)return ['需核对 · 已核链接／缺简介','pending'];if(r.link==='aggregator'||isAggregate(r.href))return ['需核对 · 聚合线索','pending'];if(r.curated)return ['需核对 · 精选原资料／链接未核','pending'];if(r.link==='publisher_unverified')return ['需核对 · 发布者链接未核','pending'];return ['需核对 · 链接待核','pending'];}
 function setView(v){view=v;limit=18; for(const key of ['all','curated','favorites'])$('view-'+key).setAttribute('aria-pressed',String(key===v)); render();}
 function resetFilters(allDates=false){$('q').value='';$('content-type').value='';$('domain').value='';$('kind').value='';$('quality').value='';previousQuality='';limit=18;if(allDates)setDate('all',day(),false);else updateURL();}
 function matches(r,ignoreQuality=false){const q=normalize($('q').value), pdate=pubDate(r), type=$('content-type').value, actualType=contentType(r), domain=$('domain').value, kind=$('kind').value, quality=$('quality').value;
   if(view==='curated'&&!r.curated||view==='favorites'&&!stars.has(r.key)&&!stars.has(r.href))return false;
   if(!dateMatches(r))return false;
   if(type==='policy'&&actualType==='case_report')return false;
   if(type==='policy_explainer'&&!['policy_explainer','policy_related_report'].includes(actualType))return false;
   if(type&&type!=='policy'&&type!=='policy_explainer'&&actualType!==type)return false;
   if(domain&&r.domain!==domain)return false;
   if(kind==='first'&&!/首创|首单|首例|首笔|首个|首家|首次|首批|率先|填补空白/.test(r.claim+' '+r.title))return false;
   if(kind==='pilot'&&!/试点|先行先试/.test(r.claim+' '+r.title))return false;
   if(!ignoreQuality){
    if(quality==='verified'&&!isReadable(r))return false;
    if(quality==='manual'&&!r.curated)return false;
    if(quality==='direct'&&!(r.verified||r.link==='publisher_unverified'))return false;
    if(quality==='pending'&&isReadable(r))return false;
   }
   return !q||normalize([r.title,r.domain,r.source,r.claim,r.summary,r.idea].join(' ')).includes(q);
 }
 const isFavorite=r=>stars.has(r.key)||stars.has(r.href);
 function updateQualityBoard(){
  const base=rows.filter(r=>matches(r,true)), ready=base.filter(isReadable).length;
  $('ready-count').textContent=ready;$('pending-count').textContent=base.length-ready;
  $('quality-denominator').textContent='分母 '+base.length+' 条（保留日期、类型、关键词、领域、口径与收藏，未应用质量筛选）';
  $('quality-scope').textContent=dateText();
  const active=$('quality').value==='verified';$('verified-toggle').setAttribute('aria-pressed',String(active));$('verified-toggle').textContent=active?'取消仅看已核＋有简介':'仅看已核＋有简介';
 }
 function showCounts(){
  $('today-count').textContent=countDays(1);$('week-count').textContent=countDays(7);$('all-count').textContent=rows.length;
  $('verified-count').textContent=(Array.isArray(availableFeed?.rows)?'原索引 '+availableFeed.rows.length+' 条；展示含精选补充 · ':'仅精选资料 · ')+rows.filter(isReadable).length+' 条可读（按链接条目）';
  $('source-count').textContent=new Set(rows.map(r=>normalize(r.source))).size;
  $('favorite-count').textContent=rows.filter(isFavorite).length;
  const daily=rows.filter(r=>firstSeenDate(r)===day()).length, unknown=rows.filter(r=>!firstSeenDate(r)).length;
  $('discovery-scope').textContent='今日首次收录 '+daily+' 条报道（按条目，不是新事件或今日发布）；首次收录未知 '+unknown+' 条（全库）。';
 }
 function button(text,fn,cls){const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
 function caseCard(r,inReportPanel=false){
  const card=el('article',null,'case'+(r.curated?' curated':'')+(isReadable(r)?' ready':' needs-review')), info=el('div',null,'card-meta'), group=el('div');
  const [tag,style]=label(r);
  group.append(el('span',r.claim,'badge'),el('span',tag,'badge '+style),el('span',contentLabel(r),'badge'),el('span',r.domain+' · '+(pubDate(r)?pubDate(r)+' 发布':(r.date||'日期未知')+'（日期待核）'),'meta'));
  const star=button(isFavorite(r)?'★ 已收藏':'☆ 收藏',()=>{if(isFavorite(r)){stars.delete(r.key);stars.delete(r.href);}else stars.add(r.key);try{localStorage.setItem('stars',JSON.stringify([...stars]));}catch{star.title='浏览器禁止保存，收藏仅本次有效';}
   if(view==='favorites')render();else{star.textContent=isFavorite(r)?'★ 已收藏':'☆ 收藏';star.setAttribute('aria-pressed',String(isFavorite(r)));showCounts();updateQualityBoard();}
  },'star');star.setAttribute('aria-pressed',String(isFavorite(r)));star.setAttribute('aria-label','收藏：'+r.title);
  info.append(group,star);card.append(info,el('h3',r.title));
  if(rows.some(other=>other!==r&&normalize(other.title)===normalize(r.title)))card.append(el('p','存在同题不同来源或入口；未据标题合并，不据此判断事件数。','meta'));
  if(dateBasis==='discovered')card.append(el('p','首次收录：'+(firstSeenDate(r)||'未知')+'（不是发布日期）','meta'));
  const event=eventForRow(r);if(event){const link=el('a','同一事件来源 · 查看归并详情 ↗','event-link');link.href=eventHref(event.event_id);link.addEventListener('click',ev=>{if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();openEvent(event.event_id);});card.append(link);}
  if(r.summary){card.append(el('div',r.curated?'历史人工校对 · 精选简介':r.editorial?(r.info.provenance==='public_article_web_review'?'历史人工校对 · 据来源整理':'据来源整理'):'来源摘录','meta'),el('p',r.summary));}else card.append(el('p','暂无可用来源正文摘录，请前往报道链接核对详情。','meta'));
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
  const evidence=el('details',null,'quality-evidence');evidence.append(el('summary','核验依据与来源说明'));
  const sourceType=r.info.source_category;
  if(typeof sourceType==='string'&&sourceType)evidence.append(el('p','来源类别：'+sourceType));
  evidence.append(el('p','链接核验：'+(typeof r.info.checked_at==='string'&&r.info.checked_at?r.info.checked_at:'时间未知')+(r.verified?'（已核发布者链接）':'（未确认为原文）')));
  evidence.append(el('p','简介状态：'+(r.summary?(r.curated?'精选原资料':r.editorial?'据来源整理':'来源摘录'):'暂无可用简介')));
  evidence.append(el('p','日期依据：'+(typeof r.info.date_evidence==='string'&&r.info.date_evidence?r.info.date_evidence:'未记录')));
  if(typeof r.info.evidence==='string'&&r.info.evidence)evidence.append(el('p','来源证据：'+r.info.evidence));
  if(typeof r.info.policy_evidence==='string'&&r.info.policy_evidence)evidence.append(el('p','政策分类依据：'+r.info.policy_evidence));
  evidence.append(el('p','说明：来源的首创口径未经独立认定。'));
  card.append(evidence);
  const coverage=coverageFor(r.href);if(coverage)card.append(renderPublisherCoverage(coverage,r));
  const detail=detailFor(r.href);
  card.append(renderAutoDetail(detail,r.href));
  if(!inReportPanel){const dlink=el('a','打开该案例详解 ↗','detail-open');dlink.href=reportHref(r.href);dlink.addEventListener('click',ev=>{if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();openReport(r.href);});actions.append(dlink);}
  const a=el('a',r.verified?'查看已核来源 ↗':r.link==='aggregator'||isAggregate(r.href)?'查看聚合报道 ↗':r.curated?'查看来源 ↗':'查看待核报道 ↗');a.href=r.href;a.target='_blank';a.rel='noopener noreferrer';actions.append(a);
  if(r.summary)actions.append(button('复制简介',async ev=>{const copyBtn=ev.currentTarget;try{await navigator.clipboard.writeText(r.title+'\n'+r.summary+'\n来源：'+r.source+'\n'+r.href);copyBtn.textContent='已复制';}catch{alert('当前浏览器不允许自动复制，请直接选择文字。');}}));
  card.append(actions);return card;
 }
 function render(){
  buildPicks();buildTopics();renderEventPanel();renderReportPanel();renderDetailIndex();renderCoverage();
  current=rows.filter(r=>matches(r)).sort((a,b)=>($('sort').value==='curated'?Number(b.curated)-Number(a.curated):0)||(basisDate(b)||'').localeCompare(basisDate(a)||'')||b.date.localeCompare(a.date)||Number(b.curated)-Number(a.curated));
  $('count').textContent=dateText()+' · 共 '+current.length+' 条'+(current.length>limit?' · 已显示 '+limit+' 条':'')+'（按报道条目计数，非事件数）';
  $('list').replaceChildren(...current.slice(0,limit).map(r=>caseCard(r)));
  if(!current.length){const box=el('div',singleMode()?'暂无 '+selectedDate+' '+(dateBasis==='discovered'?'首次收录':'已确认发布')+'且匹配当前筛选的内容。不会自动回填旧日线索。':'暂无匹配案例。','empty');box.append(el('br'),button('清除筛选',()=>{resetFilters();setView('all');}));if(dateMode!=='all')box.append(button('查看全部日期',()=>{resetFilters(true);setView('all');}));$('list').append(box);}
  $('download').disabled=!current.length;$('load-more').hidden=current.length<=limit;showCounts();updateQualityBoard();
 }
 for(const id of ['q','content-type','domain','kind','quality','sort'])$(id).addEventListener(id==='q'?'input':'change',()=>{limit=18;if(id==='content-type')updateURL();render();});
 $('verified-toggle').addEventListener('click',()=>{if($('quality').value==='verified')$('quality').value=previousQuality==='verified'?'':previousQuality;else{previousQuality=$('quality').value;$('quality').value='verified';}limit=18;render();});
 for(const v of ['all','curated','favorites'])$('view-'+v).addEventListener('click',()=>setView(v));
 $('basis-publication').addEventListener('click',()=>setBasis('publication'));$('basis-discovery').addEventListener('click',()=>setBasis('discovered'));
 $('date-today').addEventListener('click',()=>setDate('today'));
 $('date-yesterday').addEventListener('click',()=>setDate('yesterday'));
 for(const [id,mode] of [['week','week'],['all','all'],['unknown','unknown']])$('date-'+id).addEventListener('click',()=>setDate(mode));
 $('date-prev').addEventListener('click',()=>setDate('single',shift(selectedDate,-1)));
 $('date-next').addEventListener('click',()=>setDate('single',shift(selectedDate,1)));
 $('date-picker').addEventListener('change',()=>{if(validDate($('date-picker').value)&&$('date-picker').value<=day())setDate('single',$('date-picker').value);else drawDate();});
 $('date-share').addEventListener('click',async()=>{updateURL();const note=$('share-status');note.hidden=false;try{const link=new URL(location.href);if(singleMode())link.searchParams.set('date',selectedDate);await navigator.clipboard.writeText(link.href);note.textContent='已复制'+basisLabel()+'与内容类型链接。';}catch{const link=new URL(location.href);if(singleMode())link.searchParams.set('date',selectedDate);note.textContent='可复制此链接：'+link.href;}});
 const params=new URLSearchParams(location.search), initialKind=params.get('kind'), initialDate=params.get('date');
 dateBasis=params.get('by')==='discovered'?'discovered':'publication';selectedEvent=String(params.get('event')||'').slice(0,150);selectedReport=safeURL(params.get('report'))||'';
 if(['policy','policy_document','policy_explainer','case_report'].includes(initialKind))$('content-type').value=initialKind;
 if(['all','week','unknown','today','yesterday'].includes(initialDate))setDate(initialDate,day(),false);
 else if(validDate(initialDate)&&initialDate<=day())setDate('single',initialDate,false);else setDate('today',day(),false);

 $('favorites-nav').addEventListener('click',()=>{resetFilters(true);setView('favorites');$('library').scrollIntoView();});
 $('load-more').addEventListener('click',()=>{limit+=18;render();});
 const topics=['绿色金融','数字金融','科技金融','财政改革','科创债','巨灾保险','试点','全国首单'];
 function buildPicks(){
   const picks=rows.filter(r=>dateMatches(r)&&(r.curated||r.verified&&r.summary)).sort((a,b)=>Number(b.verified&&!!b.summary)-Number(a.verified&&!!a.summary)||(basisDate(b)||'').localeCompare(basisDate(a)||'')||b.date.localeCompare(a.date)).slice(0,4);
   $('picks').replaceChildren(...picks.map(r=>{const b=button(r.title,()=>{$('q').value=r.title;$('domain').value='';$('kind').value='';$('quality').value='';$('content-type').value='';updateURL();setView('all');$('library').scrollIntoView();},'pick');b.append(el('small',(basisDate(r)||(dateBasis==='discovered'?'收录未知':'日期待核'))+' · '+r.source));return b;}));
   if(!picks.length)$('picks').append(el('p',singleMode()?'该日暂无已核来源简介或精选案例。':'当前日期范围暂无可读精选。','note'));
 }
 function buildTopics(){
   $('topic-list').replaceChildren(...topics.map(topic=>{const count=rows.filter(r=>dateMatches(r)&&[r.title,r.claim,r.summary,r.domain].some(s=>String(s??'').includes(topic))).length;
    const b=button(topic,()=>{$('q').value=topic;$('domain').value='';$('kind').value='';$('quality').value='';$('content-type').value='';updateURL();setView('all');$('library').scrollIntoView();},'topic');b.append(el('span',count+' 条'));return b;}));
 }
 const knownCount=n=>Number.isFinite(n)&&n>=0&&Number.isInteger(n)?String(n):'未知';
 const knownTime=s=>typeof s==='string'&&s.trim()?s:'未知';
 const healthStatus=s=>({ok:'本轮成功',partial:'部分失败',error:'本轮失败',not_checked:'本轮未查',unknown:'未知',publisher_reached:'已读取发布者栏目',discovery_reached:'仅聚合检索可达'}[s]||'未知');
 function metrics(x){return '尝试 '+knownCount(x.attempted)+' · 成功 '+knownCount(x.succeeded)+' · 失败 '+knownCount(x.failed)+'；候选 '+knownCount(x.candidates)+' · 命中 '+knownCount(x.matched)+' · 本轮核验 '+knownCount(x.verified);}
 const channelKind=c=>c.kind==='discovery'?'discovery':c.kind==='direct'&&c.transport==='DETAIL'?'detail':c.kind==='direct'?'publisher':'unknown';
 function channelDetail(c){
   const box=el('div',null,'health-channel');
   const transport=({RSS:'RSS订阅',INDEX:'发布栏目',DETAIL:'文章正文核验',Google:'Google 聚合搜索',Bing:'Bing 聚合搜索'})[c.transport]||c.transport||'渠道类型未知';
   const institution=c.source_name||(c.kind==='discovery'?'通用关键词':'机构未知');
   let label=typeof c.label==='string'?c.label.trim():'';
   let entry=label;
   try{const u=new URL(label);if(['https:','http:'].includes(u.protocol))entry=u.hostname+u.pathname.replace(/\/$/,'');}catch{}
   if(entry.length>70)entry=entry.slice(0,67)+'…';
   const same=entry===institution||entry===transport||c.transport==='DETAIL'&&entry==='公开文章正文核验';
   box.append(el('strong',[institution,transport,!same&&entry?entry:null,healthStatus(c.status)].filter(Boolean).join(' · ')));
   if(label&&!same&&label!==entry){const d=el('details');d.append(el('summary','完整入口／检索词'),el('p',label));box.append(d);}

   box.append(el('p',metrics(c)),el('p','最近尝试：'+knownTime(c.last_attempt_at)+'；最近成功：'+knownTime(c.last_success_at)),el('p','连续失败次数：'+knownCount(c.consecutive_failures)));
   return box;
 }
 function summarizeChannels(channels,kind,title){
   const group=channels.filter(c=>channelKind(c)===kind), box=el('div',null,'health-block');
   box.append(el('strong',title));
   if(group.length){
     const success=group.filter(c=>c.status==='ok').length, partial=group.filter(c=>c.status==='partial').length, failed=group.filter(c=>c.status==='error').length;
     box.append(el('p','登记 '+group.length+' 个'+(kind==='detail'?'正文核验位（不等于已接通的站点）':'渠道（非网站在线率）')+'；成功 '+success+' · 部分失败 '+partial+' · 失败 '+failed+' · 未查或未知 '+(group.length-success-partial-failed)));
   }else box.append(el('p','渠道健康未知（没有该类逐渠道记录）。'));
   return box;
 }
 function buildSidebar(feed){
   buildPicks();buildTopics();
   const sources=Array.isArray(feed?.sources)?feed.sources:[];
   const channels=Array.isArray(feed?.health?.channels)?feed.health.channels.filter(c=>c&&['direct','discovery'].includes(c.kind)):[];
   const scan=feed?.scan||{}, status=typeof scan.status==='string'?scan.status:'unknown';
   const scanLabel={success:'采集成功',ok:'采集成功',partial:'部分来源失败',partial_success:'部分来源失败',failed:'最新采集失败（保留既有索引）',error:'本轮采集失败',legacy_snapshot:'历史索引'}[status]||'采集状态未知';
   $('source-status').textContent=(feed?scanLabel+' · 最近尝试 '+knownTime(scan.attempted_at||feed.health?.as_of)+'；索引数据时间 '+knownTime(feed.checked):'索引未加载，仅有保留的精选资料。')+'。登记来源 '+(sources.length?String(sources.length):'未知')+'；渠道成功不等于原文核实。';
   const overview=$('health-overview');overview.replaceChildren(summarizeChannels(channels,'publisher','发布者自有 RSS / 栏目'),summarizeChannels(channels,'detail','公开文章正文核验'),summarizeChannels(channels,'discovery','聚合搜索（仅发现线索）'));
   if(feed&&['attempted','succeeded','failed'].some(k=>Number.isFinite(scan[k]))){
    const total=el('div',null,'health-block');total.append(el('strong','本轮采集计数'),el('p','尝试 '+knownCount(scan.attempted)+' · 成功 '+knownCount(scan.succeeded)+' · 失败 '+knownCount(scan.failed)),el('p','扫描 '+knownCount(scan.items??feed.scanned)+' · 命中 '+knownCount(scan.matched)+' · 本轮核验成功 '+knownCount(scan.verified)+'；仅用采集总计，不跨渠道加总；不是网站在线率或累计可读条数。'));overview.append(total);
   }
   const list=$('source-list');list.replaceChildren();
   for(const [kind,title] of [['publisher','自有发布渠道'],['detail','正文核验位（非接通网站数）'],['discovery','聚合检索渠道']]){
    list.append(el('h3',title,'health-channel-group'));
    const group=channels.filter(c=>channelKind(c)===kind);
    if(group.length){for(const c of group)list.append(channelDetail(c));}
    else{
     // 兼容旧版，仅展示明确记录，不推断最近成功时间或计数。
     if(kind==='detail'){list.append(el('p','无独立正文核验渠道记录；状态未知。'));continue;}
     const legacy=sources.filter(s=>s&&typeof s.name==='string');
     if(!legacy.length){list.append(el('p','无渠道记录；状态未知。'));continue;}
     for(const s of legacy){
      const state=kind==='publisher'?(s.index_status||s.rss_status):(s.google_status||s.bing_status);
      const legacyKey=kind==='publisher'?'direct':kind;
      const snap=s[legacyKey]&&typeof s[legacyKey]==='object'?s[legacyKey]:{};
      list.append(channelDetail({...snap,source_name:s.name,kind:kind==='publisher'?'direct':'discovery',transport:kind==='publisher'?'发布渠道（旧版）':'聚合搜索（旧版）',label:'旧版记录',status:s.enabled===false?'not_checked':snap.status||state||'unknown',last_attempt_at:snap.last_attempt_at||s.checked_at}));
     }
    }
   }
 }
 $('download').addEventListener('click',()=>{
   const csvCell=value=>{let s=String(value??'');if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
   const head=['领域','口径','日期（索引）','已确认发布日期','首次收录日期 (非发布日期)','明确归并事件ID','内容类型','标题','简介或来源摘录','借鉴思路','来源','链接','质量'];
   const lines=[head,...current.map(r=>[r.domain,r.claim,r.date,pubDate(r)||'',firstSeenDate(r)||'',eventForRow(r)?.event_id||'',contentLabel(r),r.title,r.summary||'',r.idea||'',r.source,r.href,label(r)[0]])];
   const a=document.createElement('a');const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='首创观察.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 function findRawEvent(id){
   if(!id||!availableFeed||!Array.isArray(availableFeed.events))return null;
   const aliases=availableFeed.event_id_aliases||{}, visited=new Set();
   while(typeof aliases[id]==='string'&&!visited.has(id)&&visited.size<15){visited.add(id);id=aliases[id];}
   return availableFeed.events.find(e=>e&&e.event_id===id)||null;
 }
 function resolveEvent(id){const e=findRawEvent(id);return e?.review_status==='explicit'?e:null;}
 function eventForRow(r){
   const index=availableFeed?.report_url_index||{}, records=availableFeed?.reports||{};
   const reportID=r.info?.report_id||index[r.key]||index[r.href];
   return resolveEvent(r.info?.event_id||records[reportID]?.event_id);
 }
 function eventHref(id){
   const link=new URL(location.pathname,location.href);link.searchParams.set('event',id);link.hash='event-panel';return link.href;
 }
 function openEvent(id){
   selectedEvent=id;updateURL();renderEventPanel();$('event-panel').scrollIntoView({block:'start'});
 }
 function renderEventPanel(){
   const panel=$('event-panel');panel.replaceChildren();panel.hidden=!selectedEvent;if(!selectedEvent)return;
   const event=resolveEvent(selectedEvent);
   const close=button('关闭事件详情',()=>{selectedEvent='';updateURL();renderEventPanel();});
   if(!event){panel.append(el('h3','事件详情'),el('p',availableFeed?'此事件不存在、未明确审阅或索引暂不支持。未核报道不会自动冒充已归并事件。':'等待事件索引；若未加载，可刷新后重试。'),close);return;}
   const records=availableFeed.reports||{}, seenUrls=new Set(), related=[];
   for(const id of Array.isArray(event.report_ids)?event.report_ids:[]){
    const r=records[id], url=safeURL(r?.url);
    if(!r||!url||seenUrls.has(url))continue;seenUrls.add(url);related.push({r,url});
   }
   const concrete=related.filter(({r})=>!r.is_alias), compat=related.filter(({r})=>r.is_alias);
   const names=new Set(concrete.map(({r})=>typeof r.source==='string'?r.source.trim():'').filter(Boolean));
   panel.append(el('p','历史人工关系校对 · 事件详情不受当前日期筛选限制','eyebrow dark'),el('h3',event.title||'归并事件'),el('p','关联报道链接 '+concrete.length+' 条 · 来源名称 '+names.size+' 个（不含 '+compat.length+' 条收藏兼容旧链接）；这不是独立证据数。聚合和转载可能来自同源，不构成独立证明。'));
   for(const [name,value] of [['主体',event.entity],['范围',event.scope],['事件时间（非报道发布时间）',event.event_date]])if(value)panel.append(el('p',name+'：'+String(value)));
   if(event.event_date&&typeof event.event_date_basis==='string')panel.append(el('p','事件日期依据：'+event.event_date_basis));
   if(typeof event.evidence==='string'&&event.evidence)panel.append(el('p','归并审阅依据：'+event.evidence));
   for(const {r,url} of concrete){
     const role=({official_origin:'官方发布',publisher:'发布者报道',repost:'转载报道',related:'相关报道',aggregator:'聚合入口',unreviewed:'未核来源'})[r.role]||'角色未知';
     const source=el('div',null,'event-source'),a=el('a',r.title||url);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
     source.append(el('small',[r.source||'机构未知',role,r.is_alias?'原链接别名':null].filter(Boolean).join(' · ')),a);
     const date=r.date_status==='confirmed'&&validDate(r.published_date)?r.published_date:'未知';
     source.append(el('small','报道发布日期：'+date+(validDate(r.document_date)?'；文件落款：'+r.document_date:'')+(r.first_seen_basis==='observed'&&r.first_seen_at?'；首次收录：'+r.first_seen_at:'；首次收录未知')));
     if(typeof r.source_group==='string'&&r.source_group)source.append(el('small','同源标识：'+r.source_group+'（非独立证据）'));
     if(typeof r.scope==='string'&&r.scope)source.append(el('small','报道范围：'+r.scope));
     if(typeof r.evidence==='string'&&r.evidence)source.append(el('small','归并依据：'+r.evidence));
     panel.append(source);
   }
   if(compat.length){
    const d=el('details');d.append(el('summary','历史收藏兼容链接（'+compat.length+'，不计入正文或独立信源）'));
    for(const {r,url} of compat){const source=el('div',null,'event-source'),a=el('a',r.title||url);a.href=url;a.target='_blank';a.rel='noopener noreferrer';source.append(a,el('small',(r.source||'机构未知')+' · 仅兼容旧收藏／别名，非新增报道或原文确认'));d.append(source);}
    panel.append(d);
   }
   const relations=Array.isArray(availableFeed.event_relations)?availableFeed.event_relations:[];
   for(const relation of relations.filter(rel=>rel?.from===event.event_id||rel?.to===event.event_id)){
     const other=relation.from===event.event_id?relation.to:relation.from, target=resolveEvent(other);
     const p=el('p','相关，不合并：'+(relation.reason||relation.relation||'范围不同')+' ');
     if(target){const a=el('a',target.title||target.event_id);a.href=eventHref(target.event_id);p.append(a);}
     else{
      const contexts=availableFeed.context_sources||{};
      const ctx=Array.isArray(contexts)?contexts.find(x=>x?.id===other||x?.context_id===other):contexts[other];
      const raw=findRawEvent(other), report=raw&&records[raw.primary_report_id], relationSource=relation.from===event.event_id?{url:relation.to_url,title:relation.to_title}:{url:relation.from_url,title:relation.from_title}, source=ctx||report||relationSource;
      const url=safeURL(source?.url);
      if(url){const a=el('a',(source?.title||raw?.title||'查看相关公开出处')+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';p.append(a,el('small',' · 关系上下文或单例出处，不计入本事件的报道数或新增收录。'));}
      else p.append(el('small',(raw?.title||ctx?.title||'关联记录')+'（当前没有可用出处链接）'));
     }
     panel.append(p);
   }
   const actions=el('div',null,'event-actions');actions.append(button('复制事件链接',async ev=>{const b=ev.currentTarget;try{await navigator.clipboard.writeText(eventHref(event.event_id));b.textContent='已复制';}catch{const msg=el('p',eventHref(event.event_id),'note');actions.append(msg);}}),close);panel.append(actions);
 }
 function reportHref(url){const link=new URL(location.pathname,location.href);link.searchParams.set('report',url);link.hash='report-detail-panel';return link.href;}
 function canonicalReportURL(url){const map=availableFeed?.aliases||{}, direct=safeURL(url);if(!direct)return null;return Object.prototype.hasOwnProperty.call(map,url)?safeURL(map[url])||direct:direct;}
 function detailFor(url){const c=coverageFor(url), verified=c?.status==='verified'&&!isAggregate(c.source_url)?safeURL(c.source_url):null;return detailRecords.get(safeURL(url))||detailRecords.get(canonicalReportURL(url))||detailRecords.get(verified)||null;}
 function detailSections(record){
   if(!record||!['ready','partial'].includes(record.status)||!safeURL(record.source_url)||!Array.isArray(record.sections))return [];
   return record.sections.filter(s=>s&&typeof s.label==='string'&&s.label.trim()&&typeof s.text==='string'&&s.text.trim()&&typeof s.locator==='string'&&s.locator.trim()).slice(0,20);
 }
 function formalGroups(){
   const groups=detailPayload?.document_groups;
   if(!Array.isArray(groups))return null;
   return groups.filter(g=>g&&g.kind==='same_formal_document'&&g.independent_corroboration===false&&typeof g.issuer==='string'&&g.issuer.trim()&&typeof g.docket==='string'&&g.docket.trim()&&Array.isArray(g.urls)).map(g=>({...g,urls:[...new Set(g.urls.map(safeURL).filter(Boolean))]})).filter(g=>g.urls.length>=2);
 }
 function appendDocumentLinks(box,url,record){
   const candidates=[safeURL(url),canonicalReportURL(url),safeURL(record?.source_url)].filter(Boolean);
   for(const group of formalGroups()||[]){
    if(!group.urls.some(u=>candidates.includes(u)))continue;
    const wrap=el('div',null,'auto-section');wrap.append(el('h4','同一正式文件的官网入口'),el('p','自动严格匹配发文机关与文号：'+group.issuer+' · '+group.docket+'；不同入口不代表独立印证，也不代替人工归并事件。','auto-intro'));
    for(const u of group.urls){const a=el('a',(rows.find(row=>row.href===u)?.title||new URL(u).hostname+' · '+group.docket)+' ↗','auto-locator');a.href=u;a.target='_blank';a.rel='noopener noreferrer';wrap.append(a);}
    box.append(wrap);
   }
 }
 function renderAutoDetail(record,url){
   const sections=detailSections(record), box=el('details',null,'auto-explainer');
   box.append(el('summary',sections.length?'自动原文详解 · '+sections.length+' 项'+(record.status==='partial'?'（部分）':''):'自动原文详解 · 状态'));
   if(detailState==='loading'){box.append(el('p','详解索引正在读取，请稍候。','detail-message'));return box;}
   if(detailState==='failed'&&!record){box.append(el('p','详解索引读取失败，非原文不足；稍后可重试。','detail-message'));return box;}
   if(!record){box.append(el('p','本条暂没有自动详解记录；尚不能判断正文是否足够。','detail-message'));appendDocumentLinks(box,url,record);return box;}
   if(record.attempt_status==='failed'){
    box.append(el('p',sections.length?'最近一次自动补查失败，以下保留上次成功读取的原文证据。':'最近自动处理失败，将继续重试；不等于原文没有内容。','detail-message'));
   }
   if(!sections.length){
    if(record.attempt_status!=='failed'){
      const msg=record.status==='insufficient'?'原文不足，自动重试；不会根据标题猜测细节。':'详解记录不完整或未提供可定位的原文，暂不展示；不代表原文无内容。';
      box.append(el('p',msg,'detail-message'));
    }
    appendDocumentLinks(box,url,record);return box;
   }
   if(record.attempt_status==='insufficient')box.append(el('p','最近补查原文不足，仍保留上次成功读取的证据。','detail-message'));
   box.append(el('p','自动依据公开原文提取；不是人工校对，不是 AI 独立认定，也不证明“首创”。'+(record.status==='partial'?' 部分信息尚无足够原文。':''),'auto-intro'));
   const srcLink=el('a','查看依据原文 ↗','auto-locator');srcLink.href=safeURL(record.source_url);srcLink.target='_blank';srcLink.rel='noopener noreferrer';box.append(srcLink);
   if(typeof record.source==='string'&&record.source)box.append(el('p','来源：'+record.source,'auto-intro'));
   if(typeof record.scope_note==='string'&&record.scope_note.trim())box.append(el('p','信息范围：'+record.scope_note.trim(),'auto-intro'));
   if(typeof record.checked_at==='string'&&record.checked_at)box.append(el('p','最近成功读取：'+record.checked_at,'auto-intro'));
   for(const section of sections){const item=el('div',null,'auto-section');item.append(el('h4',section.label),el('p',section.text));const loc=el('a','出处：'+section.locator+' ↗','auto-locator');loc.href=safeURL(record.source_url);loc.target='_blank';loc.rel='noopener noreferrer';item.append(loc);box.append(item);}
   appendDocumentLinks(box,url,record);return box;
 }
 function openReport(url){selectedReport=safeURL(url)||'';if(!selectedReport)return;updateURL();renderReportPanel();$('report-detail-panel').scrollIntoView({block:'start'});}
 function renderReportPanel(){
   const panel=$('report-detail-panel');panel.replaceChildren();panel.hidden=!selectedReport;if(!selectedReport)return;
   const close=button('关闭单篇详解',()=>{selectedReport='';updateURL();renderReportPanel();});
   const record=detailFor(selectedReport), canonical=canonicalReportURL(selectedReport);
   const indexed=indexedURLForDetail(selectedReport,record);
   const row=rows.find(r=>r.href===canonical||r.href===selectedReport)||rows.find(r=>r.href===indexed);
   const details=el('p','单篇案例详情不受当前日期筛选限制。历史记录不计入今日发布或新发现。','note');
   panel.append(el('p','单篇来源 · 当前自动详解','eyebrow dark'),details);
   if(row){const card=caseCard(row,true);const auto=card.querySelector?.('.auto-explainer');if(auto)auto.open=true;panel.append(card);}
   else {
    const ref=el('a','查看该来源 ↗');ref.href=record&&safeURL(record.source_url)||selectedReport;ref.target='_blank';ref.rel='noopener noreferrer';
    panel.append(el('h3',record?.title||'该单篇来源'),ref);
    const box=renderAutoDetail(record,selectedReport);box.open=true;panel.append(box);
    if(!record)panel.append(el('p','此链接暂无匹配的索引条目或详解。','note'));
   }
   panel.append(button('复制单篇链接',async ev=>{const b=ev.currentTarget;try{await navigator.clipboard.writeText(reportHref(selectedReport));b.textContent='已复制';}catch{panel.append(el('p',reportHref(selectedReport),'note'));}}),close);
 }
 function renderDetailIndex(){
   const box=$('detail-picks'), message=$('detail-index-status');
   const usable=[...detailRecords.entries()].filter(([,r])=>detailSections(r).length);
   usable.sort((a,b)=>String(b[1].last_success_at||b[1].checked_at||'').localeCompare(String(a[1].last_success_at||a[1].checked_at||'')));
   box.replaceChildren();
   if(detailState==='loading'){message.textContent='正在读取详解索引…';return;}
   if(detailState==='failed'){message.textContent='详解索引读取失败，非原文不足；可稍后刷新。';return;}
   const stats=detailPayload?.stats;
   const failures=Number.isFinite(stats?.failed)?'；本轮技术失败 '+stats.failed+' 条（保留既有证据）':'';
   const docGroups=formalGroups();
   message.textContent='已有 '+usable.length+' 条可读自动详解（跨日期，非今日新增）'+failures+'；索引生成：'+knownTime(detailPayload?.generated_at)+(detailOrigin==='cached'?'（站点备份）':'')+(docGroups?'；不同官方入口匹配到同一文号 '+docGroups.length+' 组（非独立印证）':'；官网同一文号匹配状态未记录。');
   for(const [url,r] of usable.slice(0,6)){
    const title=r.title||rows.find(row=>row.href===url)?.title||'公开来源详解', a=el('a',title,'detail-index-card');
    const indexed=indexedURLForDetail(url,r)||url;
    a.href=reportHref(indexed);a.addEventListener('click',ev=>{if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey)return;ev.preventDefault();openReport(indexed);});
    a.append(el('small',detailSections(r).length+' 项原文信息 · '+(r.status==='partial'?'部分资料':'可读资料')+' · '+(r.source||'来源见原文')));box.append(a);
   }
   if(!usable.length)box.append(el('p','目前无满足“原文有段落依据”的详情；未知不补写。','note'));
 }
 function applyDetails(data,origin){
   if(!data||data.schema_version!==1||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw new Error('Details schema');
   detailPayload=data;detailRecords=new Map();detailOrigin=origin;detailState='loaded';
   for(const [key,r] of Object.entries(data.records)){const url=safeURL(key);if(url&&r&&typeof r==='object')detailRecords.set(url,r);}
   render();if(selectedReport&&!initialReportOpened){initialReportOpened=true;$('report-detail-panel').scrollIntoView({block:'start'});}
 }
 async function loadDetails(){
  async function req(url){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5500);try{const response=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!response.ok)throw new Error('HTTP');return await response.json();}finally{clearTimeout(timer);}}
  const production=location.hostname==='apasserbyx.github.io'&&location.pathname==='/finfirst/';
  if(production){try{applyDetails(await req('https://raw.githubusercontent.com/apasserbyx/apasserbyx.github.io/main/finfirst/details.json'),'raw');return;}catch{}}
  try{applyDetails(await req('./details.json'),production?'cached':'local');}catch{detailState='failed';render();}
 }
 function coverageFor(url){const u=safeURL(url);return u?coverageRecords.get(u)||coverageRecords.get(canonicalReportURL(url))||null:null;}
 function indexedURLForDetail(url,record){
    const source=safeURL(record?.source_url)||safeURL(url), indexed=safeURL(record?.indexed_url);
    if(!source||isAggregate(source))return null;
    const matches=c=>c?.status==='verified'&&safeURL(c.source_url)===source;
    if(indexed&&matches(coverageFor(indexed)))return indexed;
    for(const [old,c] of coverageRecords.entries())if(matches(c))return old;
    return null;
 }
 function coverageStatus(s){return ({budget_deferred:'达到本轮请求或时间上限，剩余留待后续自动检查',no_due:'本轮暂无到期条目',completed:'本轮寻址已完成',verified:'同报道发布方入口已核',not_found:'未找到发布方原文',ambiguous:'候选不明确',unavailable:'来源暂不可读取',unsupported:'来源暂不支持',robots_unavailable:'网站抓取规则暂不可读（未尝试正文）',robots_denied:'站点明确禁止抓取（不绕过）',restricted:'受限页面（不绕过）',not_checked:'未尝试',queued:'排队待查',failed:'本轮技术失败',partial:'部分来源失败',success:'本轮处理完成',ok:'本轮处理完成',idle:'本轮未检查',disabled:'暂未启用',error:'本轮处理失败'})[s]||'核验状态未知';}
 function coverageReason(s){return ({ready:'已读且可定位',partial:'已读（部分）',readable:'有可定位正文',eligible:'可尝试',queued:'排队待查',unsupported:'来源不支持',no_direct:'缺少已核原文入口',no_direct_link:'缺少已核原文入口',not_supported:'来源不支持',title_mismatch:'标题不匹配',body_too_short:'正文过短',body_not_extracted:'未提取到足量正文（不推断原网页长度）',body_subject_mismatch:'正文主体不匹配',technical_error:'网站暂时不可用或读取失败（稍后重试）',restricted:'受限页面（不绕过）',robots_unavailable:'网站抓取规则暂不可读（未尝试正文）',robots_denied:'站点明确禁止抓取（不绕过）',no_candidate:'无候选',date_mismatch:'发布日期不符',publication_date_unknown:'发布日期未确认',insufficient_detail:'正文信息不足',pending_check:'待核查',duplicate_target:'目标重复',not_found:'未找到同报道',ambiguous:'候选不明确',unavailable:'来源暂不可读',no_detail:'正文待提取',insufficient:'正文不足',failed:'技术失败',unknown:'原因未知',not_checked:'未检查',verified:'发布方链接已核',http_success:'HTTP成功（不等于正文）'})[s]||String(s??'未知');}
 function coverageForRowTitle(url){return rows.find(r=>r.href===safeURL(url))?.title||'';}
 function renderPublisherCoverage(c,r){
   const box=el('div',null,'publisher-coverage'), verified=c.status==='verified'&&safeURL(c.source_url)&&!isAggregate(c.source_url);
   box.append(el('p','原文寻址：'+coverageStatus(c.status),'meta'));
   if(verified){const a=el('a','打开已核发布方原文 ↗');a.href=safeURL(c.source_url);a.target='_blank';a.rel='noopener noreferrer';box.append(a);box.append(el('p','旧报道或聚合入口、收藏ID仍保留。此处核验的是同报道入口，不代表已成功提取正文。','meta'));
     if(validDate(c.publication_date))box.append(el('p','发布方页面日期：'+c.publication_date+(typeof c.date_evidence==='string'&&c.date_evidence?' · '+c.date_evidence:'')+'（原日期筛选口径仍按索引确认日期）','meta'));
   }else box.append(el('p','暂无已核发布方入口；保留原链接，不据标题或短句认定正文。','meta'));
   if(typeof c.last_attempt_at==='string'&&c.last_attempt_at)box.append(el('p','最近查找：'+c.last_attempt_at,'meta'));
   if(typeof c.evidence==='string'&&c.evidence)box.append(el('p','链接核对依据：'+c.evidence,'meta'));
   return box;
 }
 function runCount(obj,key){return obj?.run_known===false||coverageMetrics?.run_known===false?'未知':knownCount(obj?.[key]);}
 function resolverRunCount(obj,key){return obj?.run_known===false?'未知':knownCount(obj?.[key]);}
 function fixedRatio(n,total=92){return Number.isInteger(n)&&n>=0&&n<=total?String(n)+' / '+String(total):'未知 / '+total;}
 function coverageLinkRun(){
   const s=coveragePayload?.stats;if(!s||typeof s!=='object')return '同报道发布方入口核验：无本轮统计；不把找到链接当成读完正文。';
   return '同报道发布方入口核验（不等于正文读取）：当前可候选 '+knownCount(s.eligible)+'；本轮尝试 '+resolverRunCount(s,'attempted')+'、已核 '+resolverRunCount(s,'verified')+'、本轮新增已核 '+resolverRunCount(s,'new_verified')+'。未找到 '+knownCount(s.not_found)+'、候选不明 '+knownCount(s.ambiguous)+'、不可读取 '+knownCount(s.unavailable)+'；状态 '+coverageStatus(s.status)+'。';
 }
 function baselineItems(metrics){const r=metrics?.records?.baseline;return Array.isArray(r)?r:r&&typeof r==='object'?Object.values(r):[];}
 function renderCoverageRecords(metrics){
   const parent=$('coverage-records');parent.replaceChildren();
   const items=baselineItems(metrics);
   if(!items.length){parent.append(el('p','固定基线逐条记录未取得或未生成。','note'));return;}
   for(const item of items){
    if(!item||typeof item!=='object')continue;
    const original=safeURL(item.url||item.original_url||item.key), c=coverageFor(original), box=el('div',null,'coverage-record');
    box.append(el('h4',item.title||c?.title||coverageForRowTitle(original)||'基线索引条目'));
    const causes=Array.isArray(item.reasons)?item.reasons.map(coverageReason).join('、'):coverageReason(item.reason||item.status);
    box.append(el('p','状态／原因：'+causes+(item.latest_reason?' · 最近原因：'+coverageReason(item.latest_reason):'')));
    if(typeof item.readable_ever==='boolean')box.append(el('p','曾成功读取真实正文：'+(item.readable_ever?'是':'否或尚未记录')+'；本轮实际读取：'+(item.run_known!==false&&metrics?.run_known!==false&&metrics?.baseline?.run_known!==false&&typeof item.readable_this_run==='boolean'?(item.readable_this_run?'是':'未记录成功'):'未知')));
    const resolved=c?.status==='verified'?safeURL(c.source_url):null;
    const source=resolved||safeURL(item.direct_url||item.publisher_url||item.verified_source_url||item.source_url);
    if(item.current_direct===true)box.append(el('p','已有发布者链接（不等于已核正文）'));
    const linkVerified=!!resolved||item.link_verified===true||item.link_status==='verified'||item.link_status==='direct_verified'||item.publisher_verified===true||(item.original_link_status==='direct_verified'&&source===original);
    if(source&&!isAggregate(source)&&linkVerified){
      const a=el('a','已核发布方入口 ↗');a.href=source;a.rel='noopener noreferrer';a.target='_blank';box.append(a);
    }
    if(original){const old=el('a','原始索引链接 ↗');old.href=original;old.target='_blank';old.rel='noopener noreferrer';box.append(old);const detail=el('a','单篇详情 ↗');detail.href=reportHref(original);box.append(detail);}
    parent.append(box);
   }
 }
 function renderCoverage(){
   $('coverage-target').textContent='目标25 / 92（约27.2%，计划值，不是已核数量）';
   const metrics=coverageMetrics, b=metrics?.baseline, r=metrics?.rolling, s=coveragePayload?.stats;
   const fixed=!!(b&&b.total===92), title=$('coverage-status');
   if(coverageState==='loading'||coverageMetricsState==='loading')title.textContent='正在读取覆盖及正文指标…';
   else if(!fixed)title.textContent=(coverageMetricsState==='failed'?'固定基线指标读取失败；不是0条。':'固定基线统计未取得或口径不匹配。')+(coverageState==='failed'?' 发布方链接记录读取失败。':'');
   else title.textContent='固定基线对照已加载'+(coverageMetricsOrigin==='cached'?'（站点备份）':'')+' · '+(coverageState==='failed'?'发布方入口核验记录加载失败':coverageStatus(s?.status))+' · 指标生成 '+knownTime(metrics.generated_at||metrics.as_of||metrics.checked_at);
   $('coverage-eligible').textContent=fixed?fixedRatio(b.eligible_now):'未知 / 92';
   $('coverage-readable').textContent=fixed?fixedRatio(b.readable_ever):'未知 / 92';
   $('coverage-queued').textContent=fixed?fixedRatio(b.queued):'未知 / 92';
   $('coverage-run').textContent=fixed?'本轮尝试 '+runCount(b,'attempted_this_run')+' 条；本轮实际读取正文 '+runCount(b,'readable_this_run')+' 条；本轮可读结构化详情 '+runCount(b,'detail_readable_this_run')+' 条；本轮已观测 HTTP 成功 '+runCount(b,'http_success_this_run')+' 条（采样记录，不等于正文）；历史尝试 '+knownCount(b.attempted_ever)+' 条。':'未取得固定基线本轮记录，不能以0代替未知。';
   const reasons=$('coverage-reasons');reasons.replaceChildren();
   if(fixed&&b.reason_counts&&typeof b.reason_counts==='object'){for(const [reason,count] of Object.entries(b.reason_counts))reasons.append(el('span',coverageReason(reason)+'：'+knownCount(count)));}
   else reasons.append(el('span','原因明细未知'));
   $('coverage-rolling').textContent=r?'滚动库 '+knownCount(r.total)+' 条；已有发布者链接（不等于已核正文） '+knownCount(r.current_direct)+'、可尝试 '+knownCount(r.eligible_now)+'、历史实际成功读取 '+knownCount(r.readable_ever)+'、本轮读取 '+runCount(r,'readable_this_run')+'、有可读结构化详情 '+knownCount(r.detail_readable_ever)+'、排队 '+knownCount(r.queued)+'。此分母与固定92条不同。':'滚动库覆盖指标未取得；不可据固定基线推算。';
   $('coverage-link-run').textContent=coverageLinkRun();
   renderCoverageRecords(metrics);
 }
 async function loadCoverage(){
   async function req(url){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000);try{const response=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!response.ok)throw new Error('HTTP');return await response.json();}finally{clearTimeout(timer);}}
   const prod=location.hostname==='apasserbyx.github.io'&&location.pathname==='/finfirst/';
   const apply=(data,source)=>{
      if(!data||data.schema_version!==1||!data.records||typeof data.records!=='object')throw new Error('Coverage schema');
      coveragePayload=data;coverageState='loaded';coverageOrigin=source;coverageRecords=new Map();
      for(const [key,c] of Object.entries(data.records)){const url=safeURL(key);if(url&&c&&typeof c==='object')coverageRecords.set(url,c);}
      if(data.metrics&&typeof data.metrics==='object')coverageMetrics=data.metrics;
   };
   async function fetchCoverage(){
    let loaded=false;
    if(prod){try{apply(await req('https://raw.githubusercontent.com/apasserbyx/apasserbyx.github.io/main/finfirst/coverage.json'),'raw');loaded=true;}catch{}}
    if(!loaded){try{apply(await req('./coverage.json'),prod?'cached':'local');}catch{coverageState='failed';}}
   }
   async function fetchMetrics(){
    const assign=(data,source)=>{
     if(!data||data.schema_version!==1||!data.baseline||!data.rolling)throw new Error('Coverage metrics schema');
     coverageMetrics=data;coverageMetricsState='loaded';coverageMetricsOrigin=source;
    };
    if(prod){try{assign(await req('https://raw.githubusercontent.com/apasserbyx/apasserbyx.github.io/main/finfirst/coverage_metrics.json'),'raw');return;}catch{}}
    try{assign(await req('./coverage_metrics.json'),prod?'cached':'local');}catch{coverageMetricsState=coverageMetrics?'loaded':'failed';}
   }
   await Promise.all([fetchCoverage(),fetchMetrics()]);
   if(coverageMetrics&&coverageMetricsState==='failed')coverageMetricsState='loaded';
   render();
 }
 function applyFeed(f,origin){
   if(!f||!Array.isArray(f.rows))throw new Error('Invalid feed');
   availableFeed=f;
   const aliases=f.aliases&&typeof f.aliases==='object'?f.aliases:null;
   if(aliases){let changed=false;for(const old of [...stars]){const replacement=Object.prototype.hasOwnProperty.call(aliases,old)?aliases[old]:null;if(typeof replacement==='string'&&safeURL(replacement)){stars.delete(old);stars.add(replacement);changed=true;}}
    if(changed){try{localStorage.setItem('stars',JSON.stringify([...stars]));}catch{}}
   }
   // Only exact safe URL duplicates and explicit collector aliases are collapsed.
   // A matching title alone is never evidence of an identical report.
   const availableURLs=new Set(f.rows.filter(Array.isArray).map(r=>safeURL(r[7])).filter(Boolean));
   const aliasDestination=url=>{
    if(!aliases)return null;const candidate=Object.prototype.hasOwnProperty.call(aliases,url)?safeURL(aliases[url]):null;
    return candidate&&candidate!==safeURL(url)&&availableURLs.has(candidate)?candidate:null;
   };
   for(let i=rows.length-1;i>=0;i--){if(aliasDestination(rows[i].key)){seen.delete(rows[i].href);rows.splice(i,1);}}
   for(const row of f.rows){if(!Array.isArray(row)||aliasDestination(row[7]))continue;const info=(f.quality&&typeof f.quality==='object'&&f.quality[row?.[7]])||{};add(row,false,info);}
   const checked=typeof f.checked==='string'?f.checked:'时间未知';
   $('sync').textContent='索引：'+checked+(origin==='cached'?'（站点备份）':'（北京时间）');
   const state=typeof f.scan?.status==='string'?f.scan.status:'unknown';
   const scanLabel={success:'采集成功',ok:'采集成功',partial:'部分来源失败',partial_success:'部分来源失败',failed:'最新采集失败，保留既有索引',legacy_snapshot:'历史索引（未重新采集）'}[state]||'自动索引（非实时核验）';
   $('sync-detail').textContent=(origin==='cached'?'在线读取失败，展示站点备份 · ':'')+scanLabel+(Number.isFinite(f.scanned)?' · 扫描 '+f.scanned+' 条':'')+'；来源口径不等于事实认定。';
   buildSidebar(f);render();if(selectedEvent&&!initialEventOpened){initialEventOpened=true;$('event-panel').scrollIntoView({block:'start'});}
 }
 async function request(url){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5500);try{const response=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!response.ok)throw new Error('HTTP');const f=await response.json();if(!f||!Array.isArray(f.rows))throw new Error('schema');return f;}finally{clearTimeout(timer);}}
 async function init(){
  const production=location.hostname==='apasserbyx.github.io'&&location.pathname==='/finfirst/';
  if(production){try{applyFeed(await request('https://raw.githubusercontent.com/apasserbyx/apasserbyx.github.io/main/finfirst/feed.json'),'raw');return;}catch{}}
  try{applyFeed(await request('./feed.json'),production?'cached':'local');}catch{
    $('sync').textContent='仅显示精选 · 索引未加载';$('sync-detail').textContent='自动索引暂不可用，请稍后重试；不会以标题生成假简介。';buildSidebar(null);render();
  }
 }
 buildSidebar(null);render();init();loadDetails();loadCoverage();
})();
