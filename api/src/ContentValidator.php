<?php
declare(strict_types=1);

namespace Gunita;

use Opis\JsonSchema\Errors\ErrorFormatter;
use Opis\JsonSchema\Validator;

/**
 * Validates invitation content against the JSON Schema files exported from
 * the TypeScript definitions (src/lib/invitation/schema.ts), plus a few
 * checks JSON Schema cannot express (real calendar dates, known timezones).
 */
final class ContentValidator
{
    public const MAX_BYTES = 200 * 1024;

    /** @return array<string,string> path => message; empty when valid */
    public static function validate(object $content, string $mode): array
    {
        $encoded = json_encode($content, JSON_UNESCAPED_UNICODE);
        if ($encoded === false || strlen($encoded) > self::MAX_BYTES) {
            return ['/' => 'Content is too large'];
        }
        $schemaPath = dirname(__DIR__) . "/schema/invitation-content.$mode.json";
        $schema = json_decode((string) file_get_contents($schemaPath), false, 512, JSON_THROW_ON_ERROR);

        $validator = new Validator();
        $validator->setMaxErrors(10);
        // Plain JSON Schema only. In particular, opis would otherwise write
        // "default" values into the data while trying each section type
        // (e.g. Thank You's ornament ending up in Location).
        foreach (['allowDefaults', 'allowFilters', 'allowMappers', 'allowTemplates', 'allowGlobals', 'allowSlots', 'allowPragmas', 'allowDataKeyword'] as $option) {
            $validator->parser()->setOption($option, false);
        }
        // Validate a copy so validation can never change what gets saved.
        $copy = json_decode((string) $encoded, false, 512, JSON_THROW_ON_ERROR);
        $result = $validator->validate($copy, $schema);
        if (!$result->isValid()) {
            $errors = [];
            foreach ((new ErrorFormatter())->format($result->error(), false) as $path => $message) {
                $errors[$path === '' ? '/' : $path] = is_array($message) ? implode('; ', $message) : (string) $message;
            }
            return $errors;
        }

        $errors = [];
        foreach (self::dates($content) as $path => $date) {
            if (!self::isRealDate($date)) {
                $errors[$path] = 'Invalid date';
            }
        }
        // A custom celebration needs a name guests can read.
        if ($mode === 'publish' && ($content->eventType ?? null) === 'other'
            && trim((string) ($content->celebrationName ?? '')) === '') {
            $errors['/celebrationName'] = 'Celebration name is required';
        }
        // Every venue needs its map location (from the host's Google Maps link),
        // unless the venue is private.
        if ($mode === 'publish' && ($content->showAddress ?? true) !== false) {
            if (!isset($content->venueLocation)) {
                $errors['/venueLocation'] = 'Venue map location is required';
            }
            $hasReception = trim((string) ($content->receptionName ?? '')) !== ''
                || trim((string) ($content->receptionAddress ?? '')) !== ''
                || trim((string) ($content->receptionMapUrl ?? '')) !== '';
            if ($hasReception && !isset($content->receptionLocation)) {
                $errors['/receptionLocation'] = 'Reception map location is required';
            }
            foreach (($content->sections ?? []) as $s => $section) {
                if (($section->type ?? '') !== 'map' || !is_array($section->content->venues ?? null)) {
                    continue;
                }
                foreach ($section->content->venues as $v => $venue) {
                    if (!isset($venue->location)) {
                        $errors["/sections/$s/content/venues/$v/location"] = 'Venue map location is required';
                    }
                }
            }
        }
        $tz = $content->timezone ?? 'Asia/Manila';
        if (!in_array($tz, \DateTimeZone::listIdentifiers(), true)) {
            $errors['/timezone'] = 'Unknown timezone';
        }
        return $errors;
    }

    public static function isRealDate(string $date): bool
    {
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m)) {
            return false;
        }
        return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    }

    /** @return array<string,string> */
    private static function dates(object $content): array
    {
        $dates = [];
        if (isset($content->eventDate)) {
            $dates['/eventDate'] = (string) $content->eventDate;
        }
        if (isset($content->rsvp->deadline)) {
            $dates['/rsvp/deadline'] = (string) $content->rsvp->deadline;
        }
        foreach ($content->sections ?? [] as $i => $section) {
            if (($section->type ?? null) === 'schedule') {
                foreach ($section->content->items ?? [] as $j => $item) {
                    $dates["/sections/$i/content/items/$j/date"] = (string) ($item->date ?? '');
                }
            }
        }
        return $dates;
    }
}
