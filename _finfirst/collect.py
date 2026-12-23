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
seen={key(r[3]) for r in rows}
ok=[]
for term in ['金融','财政','银行','保险','债券']:
    q=url.quote(term+' (全国首单 OR 全国首笔 OR 全国首创 OR 全国首个 OR 国内首例) when:7d')
    for name,link in [('Google','https://news.google.com/rss/search?hl=zh-CN&gl=CN&ceid=CN:zh-Hans&q='+q),('Bing','https://www.bing.com/news/search?format=rss&q='+q.replace('%20when%3A7d',''))]:
        try:
            root=ET.fromstring(net.urlopen(net.Request(link,headers={'User-Agent':'Mozilla/5.0'}),timeout=15).read(3000000))
            if root.find('channel') is None: continue
            ok.append(name+term)
            for item in root.findall('.//item'):
                t=(item.findtext('title') or '').split(' - ')[0].strip()[:160]
                link=item.findtext('link') or ''
                m=re.search('全国首单|全国首笔|全国首创|全国首个|国内首例',t)
                if not m or not re.search('金融|保险|银行|贷款|信贷|债|财政|税收|融资|基金|预算|担保|证券|支付|保单',t): continue
                if key(t) in seen or not link.startswith('https://') or any(r[7]==link for r in rows): continue
                try: date=parsedate_to_datetime(item.findtext('pubDate')).astimezone(tz)
                except Exception: continue
                if not timedelta(0)<=now-date<=timedelta(days=8): continue
                source=item.findtext('source') or name+' 新闻'
                rows.append(['财政' if re.search('财政|税收|预算|政府采购',t) else '金融',m[0],date.date().isoformat(),t,'自动收录 · 首创范围待核对','请对照原文核查业务范围、主体和落地时间。',source[:60],link])
                seen.add(key(t))
        except Exception as e: print(name,term,str(e)[:100])
if not ok: raise RuntimeError('No RSS feeds available')
rows.sort(key=lambda r:r[2],reverse=True)
file.parent.mkdir(exist_ok=True)
file.write_text(json.dumps(dict(checked=now.strftime('%Y-%m-%d %H:%M'),feeds=len(ok),rows=rows),ensure_ascii=False),encoding='utf8')
print(len(ok),'feeds',len(rows),'records')
