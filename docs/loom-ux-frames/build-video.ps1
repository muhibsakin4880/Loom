$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
Set-Location $dir

$frames = @(
  @{ File='01-splash.png';             Caption='01  Splash' },
  @{ File='02-feed-trending.png';      Caption='02  Home feed - Trending' },
  @{ File='03-feed-paged.png';         Caption='03  Swipe between drops' },
  @{ File='04-spark.png';              Caption='04  Spark a drop' },
  @{ File='05-comments.png';           Caption='05  Open comments' },
  @{ File='06-comment-posted.png';     Caption='06  Post a comment' },
  @{ File='07-create-step1.png';       Caption='07  Create Loom - design CTA' },
  @{ File='08-create-step2.png';       Caption='08  Create Loom - seed drop' },
  @{ File='09-created-loom-grid.png';  Caption='09  New Loom collection' },
  @{ File='10-discover.png';           Caption='10  Discover' },
  @{ File='11-discover-search.png';    Caption='11  Search results' },
  @{ File='12-profile.png';            Caption='12  Profile hub' },
  @{ File='13-profile-settings.png';   Caption='13  Profile and QA tools' },
  @{ File='14-guest-profile.png';      Caption='14  Guest mode' },
  @{ File='15-jit-auth.png';           Caption='15  Just-in-time auth' },
  @{ File='16-auth-replay.png';        Caption='16  Signed in - spark replay' }
)

$duration = 3
$fade = 0.45

# Intro card
ffmpeg -hide_banner -loglevel error -y -f lavfi -i "color=c=0x09090B:s=720x1280:r=30:d=$duration" `
  -vf "drawtext=fontfile=font.ttf:text='LOOM':fontcolor=white:fontsize=76:x=(w-text_w)/2:y=h/2-130,drawtext=fontfile=font.ttf:text='UX WALKTHROUGH':fontcolor=0xFF7A59:fontsize=34:x=(w-text_w)/2:y=h/2-30,drawtext=fontfile=font.ttf:text='Real app - core happy path':fontcolor=0xA1A1AA:fontsize=24:x=(w-text_w)/2:y=h/2+40,format=yuv420p" `
  -r 30 "clip-00.mp4"

for ($i = 0; $i -lt $frames.Count; $i++) {
  $n = $i + 1
  $f = $frames[$i]
  $caption = $f.Caption
  ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 30 -t $duration -i $f.File `
    -vf "drawtext=fontfile=font.ttf:text='$caption':fontcolor=white:fontsize=26:box=1:boxcolor=0x09090B@0.88:boxborderw=14:x=(w-text_w)/2:y=h-180,format=yuv420p" `
    -r 30 ("clip-{0:D2}.mp4" -f $n)
}

$count = $frames.Count + 1
$inputs = @()
for ($i = 0; $i -lt $count; $i++) { $inputs += @('-i', ("clip-{0:D2}.mp4" -f $i)) }

# Build xfade chain: first input is [0:v], then each result feeds the next input.
$filter = ''
for ($i = 0; $i -lt $count - 1; $i++) {
  $offset = [math]::Round(($i + 1) * ($duration - $fade), 3)
  $left = if ($i -eq 0) { '[0:v]' } else { ('[v{0}]' -f $i) }
  $right = ('[{0}:v]' -f ($i + 1))
  $out = ('[v{0}]' -f ($i + 1))
  $filter += $left + $right + 'xfade=transition=fade:duration=' + $fade + ':offset=' + $offset + $out + ';'
}
$filter = $filter.TrimEnd(';')
$final = ('[v{0}]' -f ($count - 1))

ffmpeg -hide_banner -loglevel error -y @inputs -filter_complex $filter -map $final `
  -r 30 -c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -an 'loom-ux-walkthrough.mp4'

if ($LASTEXITCODE -ne 0) { throw "ffmpeg assembly failed: $LASTEXITCODE" }
Get-Item 'loom-ux-walkthrough.mp4' | Select-Object Name,Length
