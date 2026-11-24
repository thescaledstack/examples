#!/bin/sh
# Reproduces the two crashes and prints the output of the three commands. Needs the v04-vps-sim container (see README).
x() { docker exec vps sh -c "$1"; }
echo '### Crash 1: configuration missing (DATABASE_URL not set)'
sleep 5
echo '$ systemctl status app --no-pager -n 3'; x 'systemctl status app --no-pager -n 3' || true
echo; echo '$ journalctl -u app -n 10 --no-pager'; x 'journalctl -u app -n 10 --no-pager'
echo; echo '### Fix the config, but another process already owns port 3000'
x "sed -i 's/^# Environment=DATABASE_URL/Environment=DATABASE_URL/' /etc/systemd/system/app.service && systemctl daemon-reload"
x "nohup node -e \"require('http').createServer().listen(3000)\" >/dev/null 2>&1 &"
x 'systemctl reset-failed app; systemctl restart app'; sleep 3
echo '$ systemctl status app --no-pager -n 3'; x 'systemctl status app --no-pager -n 3' || true
echo; echo '$ journalctl -u app -n 8 --no-pager'; x 'journalctl -u app -n 8 --no-pager'
echo; echo '$ ss -ltnp | grep :3000'; x 'ss -ltnp | grep :3000'
