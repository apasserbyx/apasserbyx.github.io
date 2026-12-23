import unittest
from datetime import datetime
from schedule_guard import decide, PRIMARY, BACKUP

class ScanSlots(unittest.TestCase):
    def pick(self, now, when=None, status='ok', n=1, event='schedule', cron=PRIMARY):
        scan = {} if when is None else {'attempted_at': when,'status':status,'succeeded':n}
        take, slot, reason = decide(datetime.fromisoformat(now), event, cron, {'scan':scan})
        self.assertTrue(reason)
        return take, slot

    def test_beijing_boundaries(self):
        for now, expected in [('2026-12-23T06:59:59+08:00','2026-12-22T18'),('2026-12-23T07:00:00+08:00','2026-12-23T07'),('2026-12-23T11:59:59+08:00','2026-12-23T07'),('2026-12-23T12:00:00+08:00','2026-12-23T12'),('2026-12-23T17:59:59+08:00','2026-12-23T12'),('2026-12-23T18:00:00+08:00','2026-12-23T18'),('2026-12-24T00:02:00+08:00','2026-12-23T18')]:
            for cron in (PRIMARY,BACKUP):
                with self.subTest(now=now, cron=cron):
                    self.assertEqual(self.pick(now,cron=cron),(True,expected+':00:00+08:00'))

    def test_both_events_skip_after_good_commit(self):
        for cron in (PRIMARY,BACKUP):
            for status in ('ok','partial'):
                self.assertFalse(self.pick('2026-12-23T10:37:00+00:00','2026-12-23T18:00:00+08:00',status,1,cron=cron)[0])

    def test_failures_are_retryable(self):
        for stamp,status,n in [(None,'ok',1),('invalid','ok',1),('2026-12-23T17:59:59+08:00','ok',1),('2026-12-23T18:38:00+08:00','ok',1),('2026-12-23T18:03:00','ok',1),('2026-12-23T18:03:00+08:00','failed',1),('2026-12-23T18:02:00+08:00','partial',0)]:
            with self.subTest(stamp=stamp,status=status,n=n):
                self.assertTrue(self.pick('2026-12-23T18:37:00+08:00',stamp,status,n,cron=BACKUP)[0])

    def test_development_or_manual_runs_remain_explicit(self):
        for event in ('push','workflow_dispatch'):
            self.assertTrue(self.pick('2026-12-23T18:37:00+08:00','2026-12-23T18:12:00+08:00',event=event,cron='')[0])
