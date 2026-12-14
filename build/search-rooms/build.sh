#!/bin/sh
# Rebuild every Your Search page from pages/*.js. Run from the repo root: sh build/search-rooms/build.sh
set -e
B=build/search-rooms
for x in "admin/index.html|Admin|admin" "client/index.html|Your searches|client" "role/index.html|Search room|room" \
         "role/brief/index.html|The brief|brief" "role/process/index.html|The process|process" \
         "role/market/index.html|Market intelligence|market" "role/shortlist/index.html|Shortlist|shortlist" \
         "role/interviews/index.html|Client interviews|interviews" "role/agreement/index.html|Our agreement|agreement"; do
  o=${x%%|*}; r=${x#*|}; t=${r%%|*}; s=${r#*|}
  python3 $B/mkpage.py search-rooms/$o "$t" $B/pages/$s.js
done
