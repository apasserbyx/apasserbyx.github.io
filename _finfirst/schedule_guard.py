"""Beijing scan slots: a missed primary can be served by a delayed or backup event."""
import json
import os
import sys
from datetime import datetime, time, timedelta, timezone
from pathlib import Path

TZ = timezone(timedelta(hours=8))
PRIMARY = '0 4,10,23 * * *'
BACKUP = '37 4,10,23 * * *'


def decide(now, event, cron, feed):
    if now.tzinfo is None:
        raise ValueError("require timezone-aware clock")
    now = now.astimezone(TZ)
    slot = max(datetime.combine(now.date() - timedelta(days=d), time(h), TZ)
               for d in (0, 1) for h in (7, 12, 18)
               if datetime.combine(now.date() - timedelta(days=d), time(h), TZ) <= now)
    stamp = slot.isoformat()
    if event != 'schedule':
        return True, stamp, 'explicit non-scheduled run'
    scan = feed.get('scan') or {}
    try:
        last = datetime.fromisoformat(scan.get('attempted_at', '').replace('Z', '+00:00'))
        done = (last.tzinfo is not None and slot <= last <= now and
                scan.get('status') in ('ok', 'partial') and int(scan.get('succeeded', 0)) > 0)
    except (TypeError, ValueError, AttributeError):
        done = False
    return not done, stamp, ('successful committed scan already covers slot' if done
                             else 'no successful committed scan for slot')


def main():
    now = datetime.now(TZ)
    feed = json.loads(Path('finfirst/feed.json').read_text(encoding='utf-8'))
    name = os.environ['GITHUB_EVENT_NAME']
    cron = os.environ.get('FINFIRST_TRIGGER_CRON', '')
    if sys.argv[1] == 'gate':
        take, stamp, reason = decide(now, name, cron, feed)
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            print('take=' + str(take).lower(), file=f)
            print('slot=' + stamp, file=f)
        print(f'{name} | {stamp} | {reason} | scan={take}')
    elif sys.argv[1] == 'record':
        repo, run = os.environ['GITHUB_REPOSITORY'], os.environ['GITHUB_RUN_ID']
        scan = feed['scan']
        kind = ('backup' if cron == BACKUP else 'primary' if cron == PRIMARY else 'scheduled') if name == 'schedule' else name
        info = dict(schema_version=1, trigger=name, kind=kind, cron=cron or None,
                    slot_beijing=os.environ['FINFIRST_SLOT'], scan_started_at=scan['attempted_at'],
                    data_ready_at=now.isoformat(timespec='seconds'), status=scan['status'],
                    sources_succeeded=scan['succeeded'], sources_attempted=scan['attempted'],
                    new_matches=scan.get('new_matches'), run_url=f'https://github.com/{repo}/actions/runs/{run}')
        Path('finfirst/last-run.json').write_text(json.dumps(info, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    else:
        raise ValueError('expected gate or record')


if __name__ == '__main__':
    main()
