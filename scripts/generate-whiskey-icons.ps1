# Derives PNG sizes and whiskey.ico from assets/whiskey/whiskey-master.png; the master is only read.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
public static class CornerClear {
  // Flood-fills near-black pixels connected to the image corners to transparent.
  public static void Run(int[] px, int w, int h, int threshold) {
    var stack = new Stack<int>();
    int[] seeds = { 0, w - 1, (h - 1) * w, h * w - 1 };
    foreach (var s in seeds) stack.Push(s);
    var seen = new bool[px.Length];
    while (stack.Count > 0) {
      int i = stack.Pop();
      if (seen[i]) continue;
      seen[i] = true;
      int c = px[i];
      if (Math.Max((c >> 16) & 255, Math.Max((c >> 8) & 255, c & 255)) > threshold) continue;
      px[i] = 0;
      int x = i % w, y = i / w;
      if (x > 0) stack.Push(i - 1);
      if (x < w - 1) stack.Push(i + 1);
      if (y > 0) stack.Push(i - w);
      if (y < h - 1) stack.Push(i + w);
    }
  }
}
'@

$dir = Join-Path $PSScriptRoot '..\assets\whiskey' | Resolve-Path
$masterPath = Join-Path $dir 'whiskey-master.png'
$src = [System.Drawing.Bitmap]::FromFile($masterPath)
$w = $src.Width; $h = $src.Height

$full = New-Object System.Drawing.Bitmap $w, $h, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($full); $g.DrawImage($src, 0, 0, $w, $h); $g.Dispose()
$src.Dispose()

$rect = New-Object System.Drawing.Rectangle 0, 0, $w, $h
$data = $full.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$px = New-Object 'int[]' ($w * $h)
[System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $px, 0, $px.Length)
[CornerClear]::Run($px, $w, $h, 40)
[System.Runtime.InteropServices.Marshal]::Copy($px, 0, $data.Scan0, $px.Length)
$full.UnlockBits($data)

function New-Scaled([System.Drawing.Bitmap]$bmp, [int]$size) {
  $out = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppPArgb)
  $gr = [System.Drawing.Graphics]::FromImage($out)
  $gr.InterpolationMode = 'HighQualityBicubic'; $gr.SmoothingMode = 'HighQuality'
  $gr.PixelOffsetMode = 'HighQuality'; $gr.CompositingMode = 'SourceCopy'
  $gr.DrawImage($bmp, 0, 0, $size, $size); $gr.Dispose()
  $out
}

foreach ($s in 16, 32, 48, 64, 128, 256, 512) {
  $b = New-Scaled $full $s
  $b.Save((Join-Path $dir "whiskey-$s.png"), [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
}

$icoSizes = 16, 24, 32, 48, 64, 128, 256
$images = foreach ($s in $icoSizes) {
  $b = New-Scaled $full $s; $ms = New-Object System.IO.MemoryStream
  $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $b.Dispose()
  , $ms.ToArray()
}
$full.Dispose()

$ico = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter $ico
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$icoSizes.Count)
$offset = 6 + 16 * $icoSizes.Count
for ($i = 0; $i -lt $icoSizes.Count; $i++) {
  $s = $icoSizes[$i]; $d = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([byte]$d); $bw.Write([byte]$d); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([uint16]1); $bw.Write([uint16]32)
  $bw.Write([uint32]$images[$i].Length); $bw.Write([uint32]$offset)
  $offset += $images[$i].Length
}
foreach ($img in $images) { $bw.Write($img) }
$bw.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $dir 'whiskey.ico'), $ico.ToArray())
