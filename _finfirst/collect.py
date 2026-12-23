import json,re,html,urllib.request as net,urllib.parse as url,xml.etree.ElementTree as ET
from pathlib import Path
from email.utils import parsedate_to_datetime
from datetime import datetime,timezone,timedelta
tz=timezone(timedelta(hours=8))
now=datetime.now(tz)
file=Path('finfirst/feed.json')
old=json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
rows=old.get('rows',[])
def key(t):
    return re.sub(r'[^一-龥a-z0-9]','',t.lower())
from concurrent.futures import ThreadPoolExecutor
topics='经济 金融 财政 银行 保险 债券 消费 融资 外贸 税收 投资 资本市场 跨境支付 数字人民币 产业发展 绿色金融'.split()
signals=['全国首单 OR 全国首笔 OR 全国首创 OR 全国首个 OR 国内首例 OR 全国率先','试点 OR 先行先试 OR 首批试点']
def read(job):
    term,signal,name=job
    q=url.quote(term+' ('+signal+')')
    link=('https://news.google.com/rss/search?hl=zh-CN&gl=CN&ceid=CN:zh-Hans&q='+q+'%20when%3A7d' if name=='Google' else 'https://www.bing.com/news/search?format=rss&setlang=zh-cn&mkt=zh-CN&q='+q)
    if name=='中国新闻网':link='https://www.chinanews.com.cn/rss/'+term+'.xml'
    try:
        root=ET.fromstring(net.urlopen(net.Request(link,headers={'User-Agent':'Mozilla/5.0'}),timeout=12).read(3000000))
        if root.find('channel') is None:return None
        return [(item,name) for item in root.findall('.//item')]
    except Exception as e: print(name,term,str(e)[:80])
def clean(s):
    return re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',html.unescape(s or ''))).strip()
def parse(item,name):
    t=clean(item.findtext('title')).split(' - ')[0][:180]
    link=(item.findtext('link') or '').strip()
    if name=='Bing':
        target=url.parse_qs(url.urlsplit(link).query).get('url',[''])[0]
        if target.startswith('https://'): link=target
    m=re.search('全国首单|全国首笔|全国首创|全国首个|国内首例|全国率先|全国首例|试点|先行先试',t)
    if not m or not link.startswith('https://') or not url.urlsplit(link).hostname:return
    if re.search('财政|税收|税务|预算|政府采购|专项债|补贴',t):cat='财政'
    elif re.search('金融|保险|银行|贷款|信贷|债|融资|基金|资本市场|担保|证券|支付|保单|人民币|信托|外汇|理财|资产|期货',t):cat='金融'
    elif re.search('经济|消费|产业|外贸|贸易|跨境|电商|投资|营商环境|物流|流通|出口|进口|商贸|自由贸易|自贸|市场准入|内需|供应链',t):cat='经济'
    else:return
    date=parsedate_to_datetime(item.findtext('pubDate')).astimezone(tz)
    if not timedelta(0)<=now-date<=timedelta(days=8):return
    source=clean(item.findtext('source') or item.findtext('{http://www.bing.com/news}Source') or name+' 新闻')[:60]
    desc=clean(item.findtext('description')).replace(t,'').strip(' -')
    if len(desc)<28 or '<ol' in (item.findtext('description') or '') or desc==source:
        desc='标题导读 · '+cat+'领域'+m[0]+'报道，'+('关注试点地区、政策适用对象及实施期限。' if '试点' in t else '关注首创的业务范围、实施机构和落地条件。')
    elif len(desc)>68:desc=desc[:68]+'…'
    return [cat,m[0],date.date().isoformat(),t,desc,'自动收录，范围待核实',source,link]
jobs=[(t,s,n) for t in topics for s in signals for n in ('Google','Bing')]
jobs.extend([(t,'','中国新闻网') for t in ['finance','scroll-news']])
items=[];ok=0
with ThreadPoolExecutor(5) as pool:
    for batch in pool.map(read,jobs):
        if batch is not None:ok+=1;items.extend(batch)
if not items:raise RuntimeError('No articles returned; retain previous index')
index={key(r[3]):r for r in rows}
for item,name in items:
    try:r=parse(item,name)
    except (TypeError,ValueError,OverflowError,AttributeError):continue
    if not r:continue
    k=key(r[3]);prev=index.get(k)
    if prev and 'news.google.com' in r[7] and 'news.google.com' not in prev[7]:continue
    if prev and not prev[4].startswith(('自动收录','标题导读')):continue
    index[k]=r
rows=sorted(index.values(),key=lambda r:r[2],reverse=True)
file.write_text(json.dumps(dict(checked=now.strftime('%Y-%m-%d %H:%M'),feeds=ok,scanned=len(items),rows=rows),ensure_ascii=False),encoding='utf8')
print(ok,len(items),len(rows))
