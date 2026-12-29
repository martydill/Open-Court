#!/bin/bash
# Prints true if pull request $PR changes nothing but the website, and false otherwise. A renamed file counts under both names.
# The website's test covers all of these files, so nothing else has to be tested for them. Add only files that is true of.
set -euo pipefail
files=$(gh api --paginate "repos/$GITHUB_REPOSITORY/pulls/$PR/files?per_page=100" --jq '.[] | .filename, .previous_filename // empty')
if [ -n "$files" ] && ! grep -qvE '^(site/.+|scripts/site\.js|test/site\.test\.js)$' <<< "$files"; then echo true; else echo false; fi
