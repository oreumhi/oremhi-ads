#!/bin/sh
# 시험판 묶기: public/demo/app.js 하나로. 저장소 맨 위에서 sh demo/build.sh
set -e
bun build demo/main.js --outfile public/demo/app.js --target browser --minify
# 지금 정식 화면의 디자인(claude/tree의 src)도 같은 시험판 자료로 한 벌 더 묶는다: public/demo/live.js (주소에 &live=1). 새 디자인과 나란히 견줄 때 쓴다
T=$(mktemp -d); git archive claude/tree src | tar -x -C "$T"; mkdir "$T/demo"; cp demo/main.js demo/server.js demo/data.js demo/demo.css "$T/demo/"
(cd "$T" && bun build demo/main.js --outfile live.js --target browser --minify --define DEMO_LIVE=true); cp "$T/live.js" public/demo/live.js; rm -rf "$T"
cat > public/demo/index.html <<'HTML'
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex" />
  <meta name="theme-color" content="#0c0e14" />
  <title>나무 화면 시험판 (지어낸 자료)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
</head>
<body>
  <div id="app"></div>
  <script type="module">import(new URLSearchParams(location.search).get('live') === '1' ? '/demo/live.js' : '/demo/app.js');</script>
</body>
</html>
HTML
ls -la public/demo
