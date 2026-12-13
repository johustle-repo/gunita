<?php
// Copy to config.php (local) or to a file OUTSIDE public_html on Hostinger and
// point GUNITA_CONFIG at it. Never commit the real file.
return [
    // Long random string shared with the Next.js app (GUNITA_API_SECRET).
    // Generate with: php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
    'api_secret' => 'change-me',

    // Public site (Vercel) base URL; used in magic-link emails.
    'site_url' => 'http://localhost:3000',

    'db' => [
        'dsn' => 'mysql:host=127.0.0.1;port=3306;dbname=gunita;charset=utf8mb4',
        'user' => 'gunita',
        'password' => 'change-me',
    ],

    'mail' => [
        // Hostinger: smtp.hostinger.com, port 465, encryption 'ssl'.
        'host' => 'smtp.hostinger.com',
        'port' => 465,
        'encryption' => 'ssl', // 'ssl', 'tls' or '' (local catcher only)
        'username' => 'no-reply@example.com',
        'password' => 'change-me',
        'from_email' => 'no-reply@example.com',
        'from_name' => 'Gunita',
    ],

    'uploads' => [
        // Folder served by the web server, and the public URL for it.
        'dir' => __DIR__ . '/uploads',
        'base_url' => 'http://localhost:8080/uploads',
        'max_bytes' => 4 * 1024 * 1024,
    ],

    // Salt for hashing guest IPs in rate-limit records (any random string).
    'ip_salt' => 'change-me',
];
