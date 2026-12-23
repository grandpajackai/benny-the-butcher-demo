#!/usr/bin/env bash
# Temporary cinematic stand-ins generated from existing scene stills.
# Replace files in world/assets/cinematic/{desktop,mobile}/ with final photoreal
# clips and plates; keep the same filenames listed in manifest.json.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SRC="$ROOT/assets/scenes"
OUT="$ROOT/world/assets/cinematic"
STREET="$SRC/montana-street-hero.jpg"
CORNER="$SRC/montana-corner-tribute.jpg"
BOUTIQUE="$SRC/bsf-boutique-interior.jpg"
VINYL="$SRC/montana-vinyl-shop.jpg"
CLUB="$SRC/the-violin-room.jpg"

encode() {
  local input="$1" dest="$2" vf="$3" seconds="$4"
  ffmpeg -y -hide_banner -loglevel error -loop 1 -i "$input" \
    -vf "$vf,format=yuv420p" -t "$seconds" -r 24 \
    -c:v libx264 -preset veryfast -crf 28 -movflags +faststart -an \
    "$dest"
}

still() {
  local input="$1" dest="$2" vf="$3"
  ffmpeg -y -hide_banner -loglevel error -i "$input" -vf "$vf" -q:v 3 "$dest"
}

# Desktop 16:9 (1280x720) and mobile 9:16 (720x1280) camera moves.
build_format() {
  local tag="$1" w="$2" h="$3"
  local dir="$OUT/$tag"
  mkdir -p "$dir"

  if [[ "$tag" == "desktop" ]]; then
    local cover="scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}"
    local wide="scale=$((w+280)):$((h+160)):force_original_aspect_ratio=increase,crop=$((w+280)):$((h+160))"
  else
    local cover="scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}"
    local wide="scale=$((w+220)):$((h+280)):force_original_aspect_ratio=increase,crop=$((w+220)):$((h+280))"
  fi

  still "$CORNER" "$dir/opening-arrival.jpg" "$cover"
  still "$STREET" "$dir/opening-steps-out.jpg" "$cover"
  still "$STREET" "$dir/opening-walk-block.jpg" "$cover"
  still "$STREET" "$dir/opening-settle.jpg" "$cover"
  still "$BOUTIQUE" "$dir/boutique-interior.jpg" "$cover"
  still "$VINYL" "$dir/records-interior.jpg" "$cover"
  still "$BOUTIQUE" "$dir/transition-boutique.jpg" "$cover"
  still "$VINYL" "$dir/transition-records.jpg" "$cover"
  still "$CLUB" "$dir/transition-club.jpg" "$cover"
  if [[ "$tag" == "mobile" ]]; then
    # Keep the full seating circle; the engine pans this wide plate on a phone.
    still "$CLUB" "$dir/social-club-interior.jpg" "scale=-1:1280"
    still "$STREET" "$dir/street-playable.jpg" "scale=-1:1280"
  else
    still "$CLUB" "$dir/social-club-interior.jpg" "$cover"
    still "$STREET" "$dir/street-playable.jpg" "$cover"
  fi

  # Arrival: slow push toward the snowy block.
  encode "$CORNER" "$dir/opening-arrival.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*t/4.2':'(in_h-${h})*0.35+((in_h-${h})*0.2)*t/4.2',eq=contrast=1.06:saturation=0.92:brightness=-0.02" 4.2

  # Steps out: settle from a higher crop down to sidewalk height.
  encode "$STREET" "$dir/opening-steps-out.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*0.42':'(in_h-${h})*(0.15+0.55*t/3.6)',eq=contrast=1.05:saturation=0.94" 3.6

  # Walk the block: lateral camera drift along the storefronts.
  encode "$STREET" "$dir/opening-walk-block.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*t/4.4':'(in_h-${h})*0.62',eq=contrast=1.05:saturation=0.93" 4.4

  # Settle into standing street view.
  encode "$STREET" "$dir/opening-settle.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*(0.55-0.2*t/3.2)':'(in_h-${h})*0.58',eq=contrast=1.04:saturation=0.95" 3.2

  encode "$BOUTIQUE" "$dir/boutique-idle.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*0.5+6*sin(2*PI*t/8)':'(in_h-${h})*0.5+3*sin(2*PI*t/10)',eq=contrast=1.05:saturation=0.9" 6

  encode "$VINYL" "$dir/records-idle.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*0.48+6*sin(2*PI*t/8)':'(in_h-${h})*0.52+3*sin(2*PI*t/11)',eq=contrast=1.06:saturation=0.92" 6

  if [[ "$tag" == "mobile" ]]; then
    encode "$CLUB" "$dir/social-club-idle.mp4" \
      "scale=-1:1280,crop=720:1280:'(in_w-720)*0.5+40*sin(2*PI*t/10)':0,eq=contrast=1.07:saturation=0.88" 6
    encode "$STREET" "$dir/street-idle.mp4" \
      "scale=-1:1280,crop=720:1280:'(in_w-720)*0.5+28*sin(2*PI*t/9)':0,eq=contrast=1.04:saturation=0.94" 6
  else
    encode "$CLUB" "$dir/social-club-idle.mp4" \
      "${wide},crop=${w}:${h}:'(in_w-${w})*0.5+5*sin(2*PI*t/9)':'(in_h-${h})*0.5+3*sin(2*PI*t/12)',eq=contrast=1.07:saturation=0.88" 6
    encode "$STREET" "$dir/street-idle.mp4" \
      "${wide},crop=${w}:${h}:'(in_w-${w})*0.5+8*sin(2*PI*t/7)':'(in_h-${h})*0.55+4*sin(2*PI*t/9)',eq=contrast=1.04:saturation=0.94" 6
  fi

  # Doorway transitions: push into the facade, then the interior takes over in-engine.
  encode "$STREET" "$dir/transition-boutique.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*(0.22+0.18*t/2.2)':'(in_h-${h})*(0.45+0.2*t/2.2)',eq=contrast=1.08:brightness=-0.03*t/2.2" 2.2

  encode "$STREET" "$dir/transition-records.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*(0.42+0.12*t/2.2)':'(in_h-${h})*(0.45+0.2*t/2.2)',eq=contrast=1.08:brightness=-0.03*t/2.2" 2.2

  encode "$STREET" "$dir/transition-club.mp4" \
    "${wide},crop=${w}:${h}:'(in_w-${w})*(0.62+0.16*t/2.2)':'(in_h-${h})*(0.42+0.22*t/2.2)',eq=contrast=1.08:brightness=-0.03*t/2.2" 2.2
}

build_format desktop 1280 720
build_format mobile 720 1280

echo "Stand-in cinematic assets written to $OUT"
ls -lh "$OUT/desktop" | head
