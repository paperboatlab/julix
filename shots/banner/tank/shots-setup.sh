paperboat session stop --all >/dev/null 2>&1 || true
paperboat example open julix/02-notebook --to "$PWD" --no-open >/dev/null
paperboat session list | awk '/02-notebook/ {print $3}' | head -1 > url.txt
