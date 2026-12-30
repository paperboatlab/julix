# The releases CI tests against, one place to raise them (in a pull request that passes CI's full run with them): sourced
# by fetch-handoff.sh, fetch-gateway.sh and fetch-results-service.sh. Not "the newest": a release published between two runs of one commit changed
# the inputs under it (QA julix 0.4.1). Override with the environment to try another:
# PAPERBOAT_VERSION=v0.15.0 scripts/fetch-handoff.sh <dir>
PAPERBOAT_VERSION=${PAPERBOAT_VERSION:-v0.19.0}
SIMPLICIAL_VERSION=${SIMPLICIAL_VERSION:-v0.14.1}
# No release reads the event streams over a WebSocket yet, so the shared hub's tests build these two from commits:
# Paperboat's gateway (until 0.20.0) and Malachite (until its next release)
PAPERBOAT_GATEWAY_REF=${PAPERBOAT_GATEWAY_REF:-500a7f6e8bc2d604339829bb876fe841ebd7fdba}
MALACHITE_REF=${MALACHITE_REF:-81a0cf3206311bdeb7d56955183493b247a143f9}
