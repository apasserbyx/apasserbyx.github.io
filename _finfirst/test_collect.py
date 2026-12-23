import unittest, xml.etree.ElementTree as ET
from datetime import datetime
from unittest.mock import patch
from collect import *
NOW=datetime.fromisoformat('2026-12-23T12:00:00+08:00')
T='全国首笔金融创新贷款在本地落地'
def item(link='https://www.stcn.com/article/1.html', title=T, description='金融机构面向产业客户发放绿色贷款，用于符合条件的项目融资及企业后续生产运营支出。', date='Wed, 23 Dec 2026 01:00:00 GMT'):
    e=ET.Element('item')
    for k,v in {'title':title,'link':link,'description':description,'pubDate':date,'source':'证券时报'}.items():ET.SubElement(e,k).text=v
    return e
class Intake(unittest.TestCase):
    def test_scope(self):
        for claim in ('全国首例','国内首个','全球首单','全国首批','填补空白','突破性改革','可复制推广经验'):self.assertEqual(classify(claim+'金融创新贷款')[1],claim)
        self.assertFalse(classify('全国首个足球赛事试点'))
        self.assertFalse(classify('银行业务正常运行'))
    def test_url(self):
        self.assertFalse(host_of('javascript:alert(1)'))
        self.assertFalse(host_of('https://mof.gov.cn:8888/a'))
        self.assertFalse(host_of('https://mof.gov.cn@localhost/a'))
        self.assertFalse(source_for('https://mof.gov.cn.evil.test/a'))
        self.assertEqual(source_for('https://nb.mof.gov.cn/a')['category'],'中央机构')
        self.assertEqual(source_for('https://jrj.sh.gov.cn/a')['category'],'地方政府')
    def test_source_summary(self):
        r,q=parse(item(),'Google',None,NOW)
        self.assertEqual(r[4],MISSING)
        self.assertEqual(q['link_status'],'publisher_unverified')
        rss=source_for('https://www.chinanews.com.cn/cj/a')
        r,q=parse(item(link='https://www.chinanews.com.cn/cj/a'),'RSS',rss,NOW)
        self.assertEqual(q['summary_status'],'source_excerpt')
        self.assertNotEqual(q['link_status'],'direct_verified')
    def test_old_no_regression(self):
        r,q=parse(item(),'Google',None,NOW)
        r[4]='政府和银行联合开展创新项目；通过专项金融机制提供支持。'
        q['summary_status']='legacy'
        r2,q2=parse(item(link='https://news.google.com/rss/articles/123'),'Google',None,NOW)
        rows,quality=merge({'rows':[r],'quality':{r[7]:q}},[(r2,q2)],NOW)
        self.assertEqual(rows,[r])
    def test_enrich_no_wrong_page(self):
        r,q=parse(item(),'Google',None,NOW)
        class Headers(dict):
            def get_content_charset(self):return 'utf-8'
        h=Headers({'Content-Type':'text/html'})
        wrong='<html><title>登录页面</title><p>这里是金融产品介绍详情和相关新闻列表，官方网站欢迎访问和浏览其他产品新闻信息。</p></html>'
        with patch('collect.get_public',return_value=(wrong.encode(),r[7],h)):
            _,status=enrich(r,q.copy(),NOW);self.assertNotEqual(status['link_status'],'direct_verified')
        good='<html><title>'+T+' - 证券时报</title><p>本地银行已向产业客户实际发放绿色贷款，项目融资额度与资金用途由项目方依照公开材料披露。银行表示将继续支持科创企业。</p></html>'
        with patch('collect.get_public',return_value=(good.encode(),r[7],h)):
            _,status=enrich(r,q.copy(),NOW);self.assertEqual(status['link_status'],'direct_verified');self.assertEqual(status['summary_status'],'source_excerpt')
    def test_legacy_missing(self):
        r,q=parse(item(),'Google',None,NOW)
        r[4]='标题导读 · 金融领域全国首单报道，关注首创的业务范围、实施机构和落地条件。'
        rows,qual=merge({'rows':[r]},[],NOW)
        self.assertEqual(rows[0][4],MISSING)
        self.assertEqual(qual[r[7]]['summary_status'],'missing')
    def test_index(self):
        src=source_for('https://jrj.sh.gov.cn/ZXYW178/index.html')
        ix=PublicIndex('https://jrj.sh.gov.cn/ZXYW178/index.html',src)
        ix.feed('<a href="/ZXYW178/20261222/abcdef.html">全国首笔金融创新贷款在本地顺利落地</a><a href="https://evil.test/20261222/a">全国首单金融创新</a>')
        self.assertEqual(len(ix.items),1)
        self.assertEqual(parse(ix.items[0],'INDEX',src,NOW)[1]['link_status'],'publisher_unverified')
    def test_narrow_aliases(self):
        r,q=parse(item(link='https://news.google.com/rss/articles/123'),'Google',None,NOW)
        dest=r.copy();dest[7]='https://www.stcn.com/article/1.html'
        direct=r.copy();direct[7]='https://www.yicai.com/brief/123.html'
        old=r.copy();old[2]='2025-12-23';old[7]='https://news.google.com/rss/articles/old'
        c={'rows':[dest],'alias_patterns':{dest[7]:'全国首笔金融创新贷款'},'alias_date_window_days':3}
        quality={a[7]:dict(q) for a in (r,dest,direct,old)}
        rows,qs,aliases,rel=apply_reviewed_aliases([r,dest,direct,old],quality,c)
        self.assertEqual(rows,[dest,direct,old]);self.assertEqual(aliases,{r[7]:dest[7]})
        self.assertEqual(rel[dest[7]],[r])
        self.assertEqual(apply_reviewed_aliases(rows,qs,c,aliases)[2],aliases)
    def test_date(self):
        self.assertIsNone(parse(item(date='Wed, 01 Dec 2021 01:00:00 GMT'),'Google',None,NOW))
if __name__=='__main__':unittest.main()
