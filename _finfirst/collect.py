"""FinFirst transparent, limited public-source intake. No inference from title alone."""
import json, re, html, urllib.request as net, urllib.parse as url, xml.etree.ElementTree as ET
from pathlib import Path
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone, timedelta
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
import argparse, os
TZ = timezone(timedelta(hours=8))
BASE = Path(__file__).resolve().parent
FILE = BASE.parent / 'finfirst/feed.json'
SOURCE_REGISTRY = json.loads((BASE / 'sources.json').read_text(encoding='utf8'))
CLAIMS = r'全国首创|全国首单|全国首笔|全国首例|全国首个|全国首批|全国率先|国内首个|国内首单|国内首例|国内首笔|全球首单|全球首个|全球首笔|创新试点|先行先试|填补空白|突破性改革|可复制推广经验|试点|首单|首笔|首例'
TOPICS = '金融 财政 经济 银行 保险 债券 消费 融资 外贸 预算 资本市场 跨境支付 数字人民币 绿色金融'.split()
MISSING = '暂无独立摘要 · 请核对原报道'
AGG_DOMAINS={'news.google.com','bing.com','www.bing.com','cn.bing.com'}
SOURCE_STATUS = ('direct_verified','publisher_unverified','aggregator','unknown')
def key(t):
    return re.sub(r'[^一-龥a-z0-9]','',t.lower())
def clean(s):
    return re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',html.unescape(s or ''))).strip()
def host_of(s):
    try:
        p=url.urlsplit(s)
        if p.scheme!='https' or not p.hostname or p.username or p.password or p.port not in (443,None):return ''
        return p.hostname.lower().rstrip('.')
    except ValueError:return ''
def source_for(link):
    h=host_of(link)
    if not h:return None
    for s in SOURCE_REGISTRY:
        if 'exact_hosts' in s:
            if h in s['exact_hosts']:return s
            continue
        if any(h==d or h.endswith('.'+d) for d in s['domains']):return s
def link_status(link):
    h=host_of(link)
    return 'aggregator' if h in AGG_DOMAINS else ('publisher_unverified' if source_for(link) else 'unknown')
def classify(t):
    m=re.search(CLAIMS,t)
    if not m:return None
    if re.search('财政|税收|税务|预算|政府采购|专项债|补贴',t):cat='财政'
    elif re.search('金融|保险|银行|贷款|信贷|债券|科创债|融资|基金|资本市场|担保|证券|支付|保单|人民币|信托|外汇|理财|资产|期货',t):cat='金融'
    elif re.search('经济|消费|产业|外贸|贸易|跨境|电商|投资|营商环境|物流|流通|出口|进口|商贸|自由贸易|自贸|市场准入|内需|供应链',t):cat='经济'
    else:return None
    return cat,m.group()+ ('（范围待核）' if m.group() in ('首单','首笔','首例') else '')
def meaningful(text,title):
    text=clean(text)
    if len(text)<30 or key(text).startswith(key(title)) or key(text)==key(title):return False
    if re.search('点击|登录|订阅|记者联系|版权所有|网站地图|首创的业务范围|实施机构和落地条件|关注试点地区|暂无|标题导读|自动收录|来源：.{0,10}网$',text):return False
    return bool(re.search('[。；，,.!?：]',text))
def legacy_quality(r):
    s=source_for(r[7]);q=link_status(r[7])
    return dict(link_status=q,summary_status='missing' if not meaningful(r[4],r[3]) else 'legacy',
                checked_at=None,source_category=s['category'] if s else None,evidence='历史记录，未在此次运行重新核验')
def exact_day(value):
    if not isinstance(value,str) or not re.fullmatch(r'20\d{2}-\d{2}-\d{2}',value):return None
    try:return datetime.fromisoformat(value).date().isoformat()
    except ValueError:return None

def date_metadata(r,q):
    q=dict(q);day=exact_day(r[2])
    if q.get('date_status') is None:
        if day:
            # Historical row dates are not evidence of publication. A reviewed source can establish one.
            reviewed=q.get('provenance')=='public_article_web_review'
            sh_verified=(r[7]=='https://jrj.sh.gov.cn/ZXYW178/20261218/668535a6ec10446f911fdad13864fa41.html'
                         and day=='2026-12-18' and q.get('link_status')=='direct_verified')
            q.update(date_status='confirmed' if reviewed or sh_verified else 'unconfirmed',
                     date_kind='publication' if reviewed or sh_verified else 'unknown',
                     publication_date=day if reviewed or sh_verified else None,
                     date_evidence=('公开报道人工核对发布日期' if reviewed else '上海金融办公开栏目显示[2026-12-18]，原文直链已核验' if sh_verified else '历史索引日期，未独立确认原文发布日期'))
        elif isinstance(r[2],str) and re.fullmatch(r'20\d{2}',r[2]):
            q.update(date_status='year_only',date_kind='unknown',publication_date=None,date_evidence='历史记录仅有年份')
        else:q.update(date_status='unknown',date_kind='unknown',publication_date=None,date_evidence='没有可核验的发布日期')
    # Enforce the metadata contract: confirmed has a valid exact publication date.
    if q['date_status']=='confirmed' and not exact_day(q.get('publication_date')):
        q.update(date_status='unconfirmed',publication_date=None,date_kind='unknown',date_evidence='缺少有效发布日期')
    q.setdefault('reported_date',r[2])
    q.setdefault('updated_date',None)
    q.setdefault('document_date',None)
    q.setdefault('content_type','case_report');q.setdefault('policy_evidence',None)
    return q

def preserve_date(prev_r,prev_q,new_r,new_q):
    old=date_metadata(prev_r,prev_q);new=date_metadata(new_r,new_q);r=list(new_r)
    # Same title or same URL represents the same indexed report, not a new event.
    # First trusted publication day survives rescans, redirects, snippets and repost detection.
    if old.get('date_status')=='confirmed':
        for field in ('date_status','date_kind','publication_date','reported_date','date_evidence','updated_date'):
            new[field]=old.get(field)
        if old.get('document_date') and not new.get('document_date'):new['document_date']=old['document_date']
        r[2]=old['publication_date']
    elif new.get('date_status')!='confirmed':
        for field in ('date_status','date_kind','publication_date','reported_date','date_evidence','updated_date'):
            new[field]=old.get(field)
        r[2]=prev_r[2]
    return r,new

def jobs():
    signal=' OR '.join(CLAIMS.split('|'))
    # Moderate public discovery; publisher domain scope is an aid, not an attribution.
    for term in TOPICS[:8]:
        for name in ('Google','Bing'):
            yield term+' ('+signal+')', name, None
    for s in SOURCE_REGISTRY:
        yield '('+signal+') (金融 OR 财政 OR 经济) site:'+s['domains'][0], 'Google', s
        for link in s.get('feeds',[]):
            yield link,'RSS',s
        for link in s.get('indexes',[]):
            yield link,'INDEX',s
class GuardRedirect(net.HTTPRedirectHandler):
    def __init__(self,test):self.test=test
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if not self.test(newurl):raise ValueError('redirect outside source allowlist')
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def get_public(link,permit,timeout=9):
    if not permit(link):raise ValueError('URL not allowed')
    req=net.Request(link,headers={'User-Agent':'FinFirstIndexer/1.1 (public article index; low-volume)','Accept':'text/html,application/rss+xml,application/xml,text/xml;q=0.8'})
    opener=net.build_opener(GuardRedirect(permit))
    with opener.open(req,timeout=timeout) as r:
        return r.read(1000000),r.geturl(),r.headers
def read(job):
    term,name,s=job
    if name in ('RSS','INDEX'):link=term
    else:
        q=url.quote(term)
        link=('https://news.google.com/rss/search?hl=zh-CN&gl=CN&ceid=CN:zh-Hans&q='+q+'%20when%3A7d' if name=='Google' else 'https://www.bing.com/news/search?format=rss&setlang=zh-cn&mkt=zh-CN&q='+q)
    try:
        permit=(lambda x:source_for(x)==s) if name in ('RSS','INDEX') else (lambda x:host_of(x) in AGG_DOMAINS)
        content,final,headers=get_public(link,permit)
        if name=='INDEX':
            index=PublicIndex(final,s);index.feed(content.decode(headers.get_content_charset() or 'utf8',errors='replace'))
            return job,[(item,name,s) for item in index.items],None
        root=ET.fromstring(content)
        if root.find('channel') is None:raise ValueError('not an RSS feed')
        return job,[(item,name,s) for item in root.findall('.//item')],None
    except Exception as e:return job,[],str(e)[:100]
class PublicIndex(HTMLParser):
    # Use only a known index and dated article href; no pagination, no crawling links.
    def __init__(self,base,source):
        super().__init__(convert_charrefs=True);self.base=base;self.source=source;self.items=[];self.href=None;self.buf=[];self.seen=set()
    def handle_starttag(self,tag,attrs):
        if tag=='a':self.href=dict(attrs).get('href');self.buf=[]
    def handle_data(self,data):
        if self.href:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag!='a' or not self.href:return
        link=url.urljoin(self.base,self.href);title=clean(''.join(self.buf));self.href=None
        display_date=re.search(r'\[(20[0-9]{2})-([01][0-9])-([0-3][0-9])\]$',title)
        date=display_date or re.search(r'(20[0-9]{2})[-/]?([01][0-9])[-/]?([0-3][0-9])',url.urlsplit(link).path)
        if not date or source_for(link)!=self.source or link in self.seen or not classify(title) or not (12<=len(title)<=180):return
        try:
            dt=datetime(int(date[1]),int(date[2]),int(date[3]),tzinfo=TZ)
        except ValueError:return
        self.seen.add(link)
        item=ET.Element('item')
        for k,v in {'title':title,'link':link,'pubDate':dt.strftime('%a, %d %b %Y %H:%M:%S %z'),'source':self.source['name']}.items():ET.SubElement(item,k).text=v
        ET.SubElement(item,'finfirstDateEvidence').text='index_visible_date' if display_date else 'url_path_date'
        if len(self.items)<30:self.items.append(item)
def parse(item,name,s,now):
    t=re.sub(r'\s*\[20[0-9]{2}-[0-9]{2}-[0-9]{2}\]$','',clean(item.findtext('title'))).split(' - ')[0][:180]
    link=(item.findtext('link') or '').strip()
    if name=='Bing':
        target=url.parse_qs(url.urlsplit(link).query).get('url',[''])[0]
        if host_of(target):link=target
    result=classify(t)
    if not result or not host_of(link):return
    cat,claim=result
    dt=parsedate_to_datetime(item.findtext('pubDate'))
    if dt.tzinfo is None: dt=dt.replace(tzinfo=timezone.utc)
    dt=dt.astimezone(TZ)
    if not timedelta(0)<=now-dt<=timedelta(days=8):return
    source=clean(item.findtext('source') or item.findtext('{http://www.bing.com/news}Source') or ((s['name']+' RSS') if name=='RSS' and s else name+' 新闻'))[:60]
    publisher=source_for(link)
    # Only an actual publisher-owned RSS description can be treated as a source excerpt.
    desc=clean(item.findtext('description'))
    q=dict(link_status=link_status(link),summary_status='missing',checked_at=now.isoformat(),source_category=publisher['category'] if publisher else None,evidence=('来源公开栏目/未核实正文' if name=='INDEX' else '聚合检索/未核实正文'))
    explicit=(name=='RSS' and publisher==s) or (name=='INDEX' and publisher==s and item.findtext('finfirstDateEvidence')=='index_visible_date')
    q.update(date_status='confirmed' if explicit else 'unconfirmed',date_kind='publication' if explicit else 'unknown',
             publication_date=dt.date().isoformat() if explicit else None,reported_date=dt.date().isoformat(),
             date_evidence='来源自有RSS pubDate' if name=='RSS' and explicit else ('发布者栏目明示日期' if explicit else '聚合检索/URL推断日期，原文日期待核'),
             updated_date=None,content_type='case_report',policy_evidence=None)
    if name=='RSS' and publisher==s and meaningful(desc,t):
        desc=desc[:60].rstrip('，。； ')+'…' if len(desc)>60 else desc
        q.update(summary_status='source_excerpt',evidence='来源自有 RSS 摘录；正文未核验')
    else:desc=MISSING
    return [cat,claim,dt.date().isoformat(),t,desc,'自动收录，首创范围待核实',source,link],q
class Article(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.title='';self.description='';self.parts=[];self.active=None;self.buf=[];self.published=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='meta' and (a.get('name','').lower()=='description' or a.get('property','').lower()=='og:description'):
            self.description=a.get('content','')
        if tag=='meta' and any(a.get(k,'').lower() in ('article:published_time','datepublished','pubdate','publishdate','publish_date','publication_date','date','date.published') for k in ('property','name','itemprop')):
            # Generic Date metadata is intentionally omitted below unless explicitly publication-related.
            if a.get('name','').lower()!='date':self.published.append(a.get('content',''))
        if tag in ('title','p'):
            self.active=tag;self.buf=[]
    def handle_data(self,data):
        if self.active:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag==self.active:
            s=clean(''.join(self.buf))
            if tag=='title':self.title=s
            elif s:self.parts.append(s)
            self.active=None
def enrich(r,q,now):
    src=source_for(r[7])
    if not src:return r,q
    try:
        content,final,headers=get_public(r[7],lambda u:source_for(u)==src,timeout=14)
        if 'html' not in headers.get('Content-Type','').lower():return r,q
        charset=headers.get_content_charset() or 'utf-8'
        document=Article();document.feed(content.decode(charset,errors='replace'))
        kt=key(r[3]);kt2=key(document.title)
        if not kt or not kt2 or not (kt in kt2 or kt2 in kt or kt[:20] in kt2):return r,q
        # Require actual article-like paragraph and title match; avoid home/login/error/splash.
        paragraphs=[x for x in document.parts if meaningful(x,r[3]) and len(x)>=36]
        if not paragraphs or re.search('登录|访问受限|错误页面|验证码|请开启JavaScript',document.title):return r,q
        excerpt=next((x for x in [document.description]+paragraphs[:6] if meaningful(x,r[3]) and re.search('金融|财政|经济|银行|债券|贷款|融资|试点|首单|首笔|首个|首创|保险|投资|税|企业|政策',x)),None)
        q.update(link_status='direct_verified',checked_at=now.isoformat(),source_category=src['category'],evidence='来源网页标题与正文段落核对成功')
        pubdays={exact_day(v[:10]) for v in document.published if exact_day(v[:10])}
        if len(pubdays)==1 and q.get('date_status')!='confirmed':
            published=next(iter(pubdays));r=list(r);r[2]=published
            q.update(date_status='confirmed',date_kind='publication',publication_date=published,date_evidence='来源页明示 publication metadata')
        # Only classify policy documents when official publisher and explicit issuance both exist.
        if src['category'] in ('中央机构','地方政府') and re.search(r'^关于.{3,}的通知$|^(?:.{2,12})?关于印发.{3,}(?:通知|办法|方案)$',r[3]) and any(re.search('现印发给你们|请认真贯彻执行|自.{0,20}起施行',p) for p in paragraphs[:12]):
            q.update(content_type='policy_document',policy_evidence='官方发布者，标题及正文明确通知/规范性文件发布；不代表有效性认定')
        elif re.search('政策解读|政策说明|答记者问',r[3]) and src['category'] in ('中央机构','地方政府'):
            q.update(content_type='policy_explainer',policy_evidence='官方页面标题明示政策解读/说明')
        if excerpt and q['summary_status']!='legacy':
            # short attributed excerpt, never pretend to produce a synthesized summary
            r=list(r);r[4]=excerpt[:56].rstrip('，。； ')+('…' if len(excerpt)>56 else '')
            q.update(summary_status='source_excerpt',evidence='来源网页短摘录；首创口径未独立认定')
        return r,q
    except Exception:return r,q
def merge(old,found,now):
    index={}
    oq=old.get('quality',{})
    for r in old.get('rows',[]):
        if isinstance(r,list) and len(r)==8 and all(isinstance(s,str) for s in r) and host_of(r[7]):
            q=date_metadata(r,oq.get(r[7],legacy_quality(r)))
            r=list(r);r[3]=re.sub(r'\s*\[20[0-9]{2}-[0-9]{2}-[0-9]{2}\]$','',r[3])
            if q.get('summary_status')=='missing':r[4]=MISSING
            index[key(r[3])]=(r,q)
    byurl={r[7]:k for k,(r,q) in index.items()}
    score=lambda q: (q.get('summary_status') in ('source_excerpt','legacy'),q.get('link_status')=='direct_verified',q.get('summary_origin')=='editorial',q.get('link_status')=='publisher_unverified')
    for r,q in found:
        if r[7] in old.get('aliases',{}) and old['aliases'][r[7]] in byurl:continue
        q=date_metadata(r,q)
        k=byurl.get(r[7],key(r[3]));prev=index.get(k)
        if prev:
            # Matching title at a different URL may be a later reprint. Preserve prior
            # canonical/report date rather than silently treating it as today's new case.
            if prev[0][7]!=r[7] and prev[0][2]!=r[2] and exact_day(prev[0][2]) and exact_day(r[2]) and r[2]>prev[0][2]:
                continue
            if score(prev[1])>score(q):
                # Better old summary/source can still gain trustworthy date only for same URL.
                if prev[0][7]==r[7] and prev[1].get('date_status')!='confirmed' and q.get('date_status')=='confirmed':
                    oldr,oldq=prev;oldr=list(oldr);oldr[2]=q['publication_date'];oldq=dict(oldq)
                    for field in ('date_status','date_kind','publication_date','reported_date','date_evidence','updated_date'):oldq[field]=q.get(field)
                    index[k]=(oldr,oldq)
                continue
            if prev[0][7]==r[7] or prev[1].get('date_status')=='confirmed':
                r,q=preserve_date(*prev,r,q)
            elif prev[1].get('date_status')!='confirmed' and q.get('date_status')!='confirmed':
                r,q=preserve_date(*prev,r,q)
        index[k]=(r,q);byurl[r[7]]=k
    records=sorted(index.values(),key=lambda v:(v[0][2],score(v[1])),reverse=True)
    return [r for r,q in records],{r[7]:q for r,q in records}
def apply_reviewed_aliases(rows,quality,curated,old_aliases=None):
    aliases=dict(old_aliases or {})
    related={}
    byurl={r[7]:r for r in curated.get('rows',[])}
    present={r[7] for r in rows}
    kept=[]
    for r in rows:
        link=r[7]
        target=None
        # Alias only unreviewed aggregator URLs; never merge independent source pages.
        if link_status(link)=='aggregator' and quality.get(link,{}).get('summary_status')!='source_excerpt':
            for dest,pattern in curated.get('alias_patterns',{}).items():
                if dest not in byurl or dest not in present or not re.search(pattern,r[3]):continue
                try:days=abs((datetime.fromisoformat(r[2])-datetime.fromisoformat(byurl[dest][2])).days)
                except ValueError:continue
                if days<=min(7,curated.get('alias_date_window_days',3)):
                    target=dest;break
        if target:
            aliases[link]=target
            related.setdefault(target,[]).append(r)
        else:kept.append(r)
    return kept,{r[7]:quality[r[7]] for r in kept},aliases,related
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--file',type=Path,default=FILE);ap.add_argument('--migrate-only',action='store_true');ap.add_argument('--quick',action='store_true');args=ap.parse_args()
    now=datetime.now(TZ);file=args.file
    old=json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
    source_states={s['name']:dict(name=s['name'],category=s['category'],enabled=True,status='not_checked',checked_at=None) for s in SOURCE_REGISTRY}
    found=[];ok=0;scanned=0;failures=0
    if not args.migrate_only:
        schedule=list(jobs())
        if args.quick:schedule=[x for x in schedule if x[1] in ('RSS','INDEX')]+[x for x in schedule if x[1]=='Bing'][:3]
        with ThreadPoolExecutor(4) as pool:
            results=list(pool.map(read,schedule))
        for job,items,error in results:
            _,name,s=job
            if error:failures+=1
            else:ok+=1;scanned+=len(items)
            if s:
                st=source_states[s['name']]
                st[name.lower()+'_status']='error' if error else 'ok'
                st.update(status='publisher_reached' if name in ('INDEX','RSS') and not error else ('discovery_reached' if not error and st['status']!='publisher_reached' else st['status'] if st['status']=='publisher_reached' else 'error'),checked_at=now.isoformat())
            for item,n,ss in items:
                try:record=parse(item,n,ss,now)
                except (TypeError,ValueError,OverflowError,AttributeError):continue
                if record:found.append(record)
        if not ok or not scanned:
            raise RuntimeError('No articles returned; prior index retained')
        # At most eight direct article checks, one per publisher, to avoid hammering.
        seen=set();eligible=[]
        for i,(r,q) in enumerate(found):
            s=source_for(r[7])
            if s and s['name'] not in seen and len(eligible)<8:
                seen.add(s['name']);eligible.append(i)
        for i in eligible:found[i]=enrich(*found[i],now)
    matched_auto=len(found)
    # Independently reviewed cases are retained on every run.
    curated=BASE/'verified_cases.json';c={}
    if curated.exists():
        c=json.loads(curated.read_text(encoding='utf8'))
        found+=list((r,c['quality'][r[7]]) for r in c.get('rows',[]) if r[7] in c.get('quality',{}))
    rows,quality=merge(old,found,now)
    rows,quality,aliases,related=apply_reviewed_aliases(rows,quality,c,old.get('aliases',{}))
    for dest,old_related in old.get('related',{}).items():
        merged={r[7]:r for r in old_related+related.get(dest,[])}
        related[dest]=list(merged.values())
    result=dict(old,schema_version=3,rows=rows,quality=quality,aliases=aliases,related=related,sources=list(source_states.values()) if not args.migrate_only else old.get('sources',list(source_states.values())))
    if not args.migrate_only:result.update(checked=now.strftime('%Y-%m-%d %H:%M'),feeds=ok,scanned=scanned,scan=dict(status='partial' if failures else 'ok',attempted=ok+failures,succeeded=ok,failed=failures,items=scanned,matched=matched_auto,reviewed_seeded=len(found)-matched_auto))
    else:result.setdefault('scan',{'status':'legacy_snapshot','failed':None})
    temp=file.with_suffix(file.suffix+'.tmp')
    temp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    os.replace(temp,file)
    print(json.dumps(dict(feeds=ok,scanned=scanned,matched=len(found),rows=len(rows),direct_verified=sum(q['link_status']=='direct_verified' for q in quality.values())),ensure_ascii=False))
if __name__=='__main__':main()
