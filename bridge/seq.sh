#!/bin/bash
# Claude's side: run several presses in a row. Each step waits for the page's
# next snapshot and checks it shows what the step expects; stops on a mismatch.
#   bash seq.sh "<expect regex>|<control>[|values][|say]" ...
cd "$(dirname "$0")"
for step in "$@"; do
  IFS='|' read -r expect act vals say <<< "$step"
  seq=$(cat state.seq)
  if ! grep -qE -- "$expect" state.txt; then echo "STOP before $act: '$expect' not on screen #$seq"; break; fi
  if [ -n "$vals" ]; then node move.js "$seq" "$act" "$vals" -- "$say"; else node move.js "$seq" "$act" -- "$say"; fi
  until [ "$(cat state.seq)" != "$seq" ]; do sleep 1; done
done
echo "=== now at #$(cat state.seq)"; cat state.txt
