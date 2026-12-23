#!/bin/sh
# Vercel runs this before building. Exit 0 skips the build, exit 1 builds.
# Skip only if nothing that ships has changed since the last deployment.
[ -n "$VERCEL_GIT_PREVIOUS_SHA" ] || exit 1
git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- . \
  ':(exclude)*.md' ':(exclude)docs' ':(exclude).github' ':(exclude).claude' \
  ':(exclude)e2e' ':(exclude)*.test.ts' 2>/dev/null || exit 1
