# The releases CI tests against, one place to raise them (in a pull request that passes CI's full run with them): sourced
# by fetch-handoff.sh, fetch-gateway.sh and fetch-results-service.sh. Not "the newest": a release published between two runs of one commit changed
# the inputs under it (QA julix 0.4.1). Override with the environment to try another:
# PAPERBOAT_VERSION=v0.15.0 scripts/fetch-handoff.sh <dir>
PAPERBOAT_VERSION=${PAPERBOAT_VERSION:-v0.17.0}
SIMPLICIAL_VERSION=${SIMPLICIAL_VERSION:-v0.14.1}
MALACHITE_VERSION=${MALACHITE_VERSION:-v0.15.5}
