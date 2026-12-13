<?php
declare(strict_types=1);

namespace Gunita;

final class Security
{
    /** 32 random bytes as base64url (43 chars). */
    public static function token(int $bytes = 32): string
    {
        return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', '-_'), '=');
    }

    /** Replaceable only by tests (to force a collision); null in production. */
    public static ?\Closure $publicIdSource = null;

    /** 128-bit public invitation id: 22 base64url chars. */
    public static function publicId(): string
    {
        return self::$publicIdSource !== null ? (self::$publicIdSource)() : self::token(16);
    }

    public static function hash(string $value): string
    {
        return hash('sha256', $value);
    }

    public static function keyed(string $value, string $salt): string
    {
        return hash_hmac('sha256', $value, $salt);
    }

    public static function equals(string $expected, ?string $given): bool
    {
        return $given !== null && $given !== '' && hash_equals($expected, $given);
    }

    /** Removes control characters (keeps newlines where allowed) and trims. */
    public static function cleanText(mixed $value, int $max, bool $multiline = false): string
    {
        if (!is_string($value)) {
            return '';
        }
        $pattern = $multiline ? '/[^\P{C}\n]/u' : '/\p{C}/u';
        $clean = trim((string) preg_replace($pattern, '', $value));
        return mb_substr($clean, 0, $max);
    }
}

final class RateLimiter
{
    public function __construct(private readonly Db $db)
    {
    }

    /** Counts a hit; returns false when the bucket is over its limit. */
    public function hit(string $name, int $limit, int $windowSeconds): bool
    {
        $windowStart = gmdate('Y-m-d H:i:s', intdiv(time(), $windowSeconds) * $windowSeconds);
        $bucket = Security::hash($name);
        $this->db->run(
            'INSERT INTO rate_limits (bucket, window_start, hits) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE hits = hits + 1',
            [$bucket, $windowStart],
        );
        $row = $this->db->one('SELECT hits FROM rate_limits WHERE bucket = ? AND window_start = ?', [$bucket, $windowStart]);
        // Occasional cleanup of old windows.
        if (random_int(1, 200) === 1) {
            $this->db->run('DELETE FROM rate_limits WHERE window_start < ?', [Db::now(-2 * 86400)]);
        }
        return (int) ($row['hits'] ?? 0) <= $limit;
    }
}
