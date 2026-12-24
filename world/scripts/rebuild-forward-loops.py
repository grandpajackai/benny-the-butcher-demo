#!/usr/bin/env python3
"""Rebuild Social Club idle loops as forward-only clips.

The filmed idle is a ping-pong: frames 0-71 play forward, then frames 72-143
play the same motion in reverse. Smoke sinks and the glass reach pulls back.
This keeps the forward half and crossfades the loop seam.
"""

import os
import subprocess
import tempfile

import cv2
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSET = os.path.join(ROOT, "assets", "cinematic")
FORWARD_FRAMES = 72
OVERLAP = 10


def read_frames(path):
    cap = cv2.VideoCapture(path)
    frames = []
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(frame)
    cap.release()
    return frames, fps


def crossfade_loop(frames, overlap):
    body = frames[:-overlap]
    out = []
    for i, frame in enumerate(body):
        if i < overlap:
            t = (i + 1) / (overlap + 1)
            mixed = cv2.addWeighted(frames[-(overlap - i)], 1 - t, frame, t, 0)
            out.append(mixed)
        else:
            out.append(frame)
    return out


def encode(frames, fps, dest):
    height, width = frames[0].shape[:2]
    fd, tmp = tempfile.mkstemp(suffix=".mp4")
    os.close(fd)
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{width}x{height}",
        "-r", f"{fps:.3f}", "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for frame in frames:
        proc.stdin.write(np.ascontiguousarray(frame).tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError("ffmpeg failed for " + dest)
    os.replace(tmp, dest)


def rebuild(fmt):
    src = os.path.join(ASSET, fmt, "social-club-idle.mp4")
    frames, fps = read_frames(src)
    if len(frames) < FORWARD_FRAMES:
        raise RuntimeError(src + " is shorter than the forward half")
    # If the file is already the rebuilt forward loop, do not trim it again.
    if len(frames) <= FORWARD_FRAMES:
        print(fmt, "social-club-idle.mp4 already forward-only:", len(frames))
        return
    looped = crossfade_loop(frames[:FORWARD_FRAMES], OVERLAP)
    encode(looped, fps, src)
    print(fmt, "social-club-idle.mp4", len(frames), "->", len(looped))


def reverse_exit(fmt, stem):
    src = os.path.join(ASSET, fmt, stem + ".mp4")
    dest = os.path.join(ASSET, fmt, stem + "-exit.mp4")
    poster = os.path.join(ASSET, fmt, stem + "-exit.jpg")
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", src, "-vf", "reverse", "-an",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", dest,
    ])
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", dest, "-frames:v", "1", "-q:v", "3", poster,
    ])


def main():
    for fmt in ("desktop", "mobile"):
        rebuild(fmt)
        for stem in ("transition-boutique", "transition-records", "transition-club"):
            reverse_exit(fmt, stem)


if __name__ == "__main__":
    main()
