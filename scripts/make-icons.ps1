Add-Type -AssemblyName System.Drawing

$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded squircle
$rect = New-Object System.Drawing.Rectangle 16, 16, 224, 224
$radius = 48
$d = $radius * 2
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
$path.AddArc($rect.Right - $d, $rect.Y, $d, $d, 270, 90)
$path.AddArc($rect.Right - $d, $rect.Bottom - $d, $d, $d, 0, 90)
$path.AddArc($rect.X, $rect.Bottom - $d, $d, $d, 90, 90)
$path.CloseFigure()

# Background Brush
$blueColor = [System.Drawing.Color]::FromArgb(0, 113, 227)
$bgBrush = New-Object System.Drawing.SolidBrush $blueColor
$g.FillPath($bgBrush, $path)

# Draw Calendar grid inside (White)
$whitePen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 12
$whitePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$whitePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

# Calendar outer box
$calRect = New-Object System.Drawing.Rectangle 64, 76, 128, 116
$calRadius = 16
$cd = $calRadius * 2
$calPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$calPath.AddArc($calRect.X, $calRect.Y, $cd, $cd, 180, 90)
$calPath.AddArc($calRect.Right - $cd, $calRect.Y, $cd, $cd, 270, 90)
$calPath.AddArc($calRect.Right - $cd, $calRect.Bottom - $cd, $cd, $cd, 0, 90)
$calPath.AddArc($calRect.X, $calRect.Bottom - $cd, $cd, $cd, 90, 90)
$calPath.CloseFigure()
$g.DrawPath($whitePen, $calPath)

# Calendar binder rings
$g.DrawLine($whitePen, 96, 56, 96, 84)
$g.DrawLine($whitePen, 160, 56, 160, 84)

# Calendar horizontal dividing line
$thinPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 8
$g.DrawLine($thinPen, 64, 116, 192, 116)

# Calendar dots (days)
$whiteBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
$dots = @(
    @(92, 140), @(128, 140), @(164, 140),
    @(92, 164), @(128, 164), @(164, 164)
)
foreach ($dot in $dots) {
    $g.FillEllipse($whiteBrush, ($dot[0] - 6), ($dot[1] - 6), 12, 12)
}

$g.Dispose()

# Save PNG
if (!(Test-Path "build")) { New-Item -ItemType Directory -Path "build" | Out-Null }
if (!(Test-Path "public")) { New-Item -ItemType Directory -Path "public" | Out-Null }
$bmp.Save("public/icon.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Save("build/icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

# Save ICO using System.Drawing.Icon
$hIcon = $bmp.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($hIcon)
$fileStream = New-Object System.IO.FileStream "build/icon.ico", ([System.IO.FileMode]::Create)
$icon.Save($fileStream)
$fileStream.Close()
$icon.Dispose()
$bmp.Dispose()

Write-Output "Successfully created build/icon.ico and public/icon.png!"
