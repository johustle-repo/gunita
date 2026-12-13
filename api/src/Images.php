<?php
declare(strict_types=1);

namespace Gunita;

/**
 * Stores uploaded photos. Every image is decoded and re-encoded with GD, which
 * drops EXIF metadata (including GPS location from phone cameras) and anything
 * that is not a real image. Files get random names.
 */
final class Images
{
    private const MAX_EDGE = 2400;
    private const MAX_PIXELS = 40_000_000;
    private const ALLOWED = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP];

    /** @param array{dir:string,max_bytes:int} $config */
    public function __construct(private readonly array $config)
    {
    }

    /** @return array{fileName:string,mime:string,bytes:int,width:int,height:int} */
    public function store(string $tmpPath): array
    {
        $size = filesize($tmpPath);
        if ($size === false || $size > (int) $this->config['max_bytes']) {
            throw new HttpError(413, 'Photo is too large');
        }
        $info = @getimagesize($tmpPath);
        if ($info === false || !in_array($info[2], self::ALLOWED, true)) {
            throw new HttpError(422, 'Only JPG, PNG or WebP photos are allowed');
        }
        [$width, $height] = $info;
        if ($width < 1 || $height < 1 || $width * $height > self::MAX_PIXELS) {
            throw new HttpError(422, 'Photo dimensions are not supported');
        }
        $source = @imagecreatefromstring((string) file_get_contents($tmpPath));
        if ($source === false) {
            throw new HttpError(422, 'Photo could not be read');
        }
        if ($info[2] === IMAGETYPE_JPEG) {
            $source = $this->applyExifOrientation($source, $tmpPath);
        }

        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::MAX_EDGE / max($width, $height));
        $newWidth = max(1, (int) round($width * $scale));
        $newHeight = max(1, (int) round($height * $scale));
        $target = imagecreatetruecolor($newWidth, $newHeight);
        imagealphablending($target, false);
        imagesavealpha($target, true);
        imagecopyresampled($target, $source, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
        imagedestroy($source);

        $dir = rtrim($this->config['dir'], '/');
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new \RuntimeException('Upload folder is not writable');
        }
        $useWebp = function_exists('imagewebp');
        $fileName = Security::token(16) . ($useWebp ? '.webp' : '.jpg');
        $path = "$dir/$fileName";
        $ok = $useWebp ? imagewebp($target, $path, 82) : imagejpeg($target, $path, 85);
        imagedestroy($target);
        if (!$ok) {
            throw new \RuntimeException('Could not save photo');
        }
        return [
            'fileName' => $fileName,
            'mime' => $useWebp ? 'image/webp' : 'image/jpeg',
            'bytes' => (int) filesize($path),
            'width' => $newWidth,
            'height' => $newHeight,
        ];
    }

    /** Phone photos are often stored sideways with an EXIF rotation flag. */
    private function applyExifOrientation(\GdImage $image, string $path): \GdImage
    {
        if (!function_exists('exif_read_data')) {
            return $image;
        }
        $exif = @exif_read_data($path);
        $angle = match ((int) ($exif['Orientation'] ?? 1)) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };
        if ($angle === 0) {
            return $image;
        }
        $rotated = imagerotate($image, $angle, 0);
        return $rotated === false ? $image : $rotated;
    }
}
