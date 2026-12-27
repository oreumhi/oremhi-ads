#!/bin/sh
# 시험판 묶기: public/demo/app.js 하나로. 저장소 맨 위에서 sh demo/build.sh
set -e
bun build demo/main.js --outfile public/demo/app.js --target browser --minify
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
  <script type="module" src="/demo/app.js"></script>
</body>
</html>
HTML
ls -la public/demo
