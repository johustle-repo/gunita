<?php
declare(strict_types=1);

require __DIR__ . '/vendor/autoload.php';

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

/** Loads config from GUNITA_CONFIG (recommended on Hostinger) or api/config.php. */
function gunita_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }
    $path = getenv('GUNITA_CONFIG') ?: '';
    if ($path === '') {
        // Prefer gunita-config.php in a parent folder (outside public_html),
        // e.g. the hosting account's home folder; else api/config.php.
        $path = __DIR__ . '/config.php';
        $dir = dirname(__DIR__);
        for ($i = 0; $i < 6 && $dir !== dirname($dir); $i++, $dir = dirname($dir)) {
            if (is_file("$dir/gunita-config.php")) {
                $path = "$dir/gunita-config.php";
                break;
            }
        }
    }
    if (!is_file($path)) {
        http_response_code(500);
        header('Content-Type: application/json');
        echo '{"error":"Server not configured"}';
        exit;
    }
    $config = require $path;
    return $config;
}
