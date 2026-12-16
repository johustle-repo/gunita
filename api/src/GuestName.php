<?php
declare(strict_types=1);

namespace Gunita;

/**
 * Turns names into comparable keys, so "DELA CRUZ, Juan P." on the host's
 * list matches "Juan dela Cruz" typed by the guest: letter case, accents,
 * punctuation and word order never matter.
 */
final class GuestName
{
    private const TITLES = ['mr', 'mrs', 'ms', 'dr', 'engr', 'atty'];

    private const ACCENTS = [
        'à' => 'a', 'á' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'å' => 'a', 'ç' => 'c',
        'è' => 'e', 'é' => 'e', 'ê' => 'e', 'ë' => 'e', 'ì' => 'i', 'í' => 'i', 'î' => 'i', 'ï' => 'i',
        'ñ' => 'n', 'ò' => 'o', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ö' => 'o', 'ø' => 'o',
        'ù' => 'u', 'ú' => 'u', 'û' => 'u', 'ü' => 'u', 'ý' => 'y', 'ÿ' => 'y',
    ];

    /** The full name; empty when it has no letters or digits. */
    public static function key(string $name): string
    {
        return self::join(self::words($name));
    }

    /** The name without titles and single-letter initials, if at least two words remain. */
    public static function looseKey(string $name): string
    {
        $words = self::words($name);
        $main = array_filter($words, static fn ($w) => mb_strlen($w) > 1 && !in_array($w, self::TITLES, true));
        return self::join(count($main) >= 2 ? $main : $words);
    }

    /** @return list<string> */
    private static function words(string $name): array
    {
        $name = strtr(mb_strtolower($name, 'UTF-8'), self::ACCENTS);
        // Combining marks (decomposed accents) and apostrophes vanish; other
        // punctuation separates words.
        $name = (string) preg_replace(["/[\\p{M}'’‘`]+/u", '/[^\p{L}\p{N}]+/u'], ['', ' '], $name);
        // "De la Cruz" and "Dela Cruz" are the same surname.
        $name = (string) preg_replace('/\bde (la|los|las)\b/u', 'de$1', $name);
        return preg_split('/ /', $name, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    }

    /** @param array<string> $words */
    private static function join(array $words): string
    {
        sort($words, SORT_STRING);
        return mb_substr(implode(' ', $words), 0, 255);
    }
}
