<?php
// Local Docker config only. Values come from docker-compose.yml and the
// optional .env.docker file; these are development defaults, not secrets.
//
// By default every email goes to Mailpit (http://localhost:8025), a local
// inbox, and nothing is delivered to real addresses. To deliver real emails
// while developing, set SMTP_* in .env.docker (see .env.docker.example).
$smtpHost = getenv('SMTP_HOST') ?: '';
$realSmtp = $smtpHost !== '';

return [
    'api_secret' => getenv('GUNITA_API_SECRET') ?: 'dev-secret',
    'site_url' => getenv('SITE_URL') ?: 'http://localhost:3000',
    'db' => [
        'dsn' => 'mysql:host=db;port=3306;dbname=gunita;charset=utf8mb4',
        'user' => 'gunita',
        'password' => 'gunita-dev',
    ],
    'mail' => $realSmtp ? [
        'host' => $smtpHost,
        'port' => (int) (getenv('SMTP_PORT') ?: 465),
        'encryption' => getenv('SMTP_ENCRYPTION') ?: 'ssl',
        'username' => getenv('SMTP_USERNAME') ?: '',
        'password' => getenv('SMTP_PASSWORD') ?: '',
        'from_email' => getenv('SMTP_FROM') ?: (getenv('SMTP_USERNAME') ?: ''),
        'from_name' => 'Gunita',
    ] : [
        'host' => 'mail',
        'port' => 1025,
        'encryption' => '',
        'username' => '',
        'password' => '',
        'from_email' => 'no-reply@gunita.local',
        'from_name' => 'Gunita',
    ],
    'uploads' => [
        'dir' => '/var/www/html/uploads',
        'base_url' => getenv('UPLOADS_BASE_URL') ?: 'http://localhost:8080/uploads',
        'max_bytes' => 4 * 1024 * 1024,
    ],
    'ip_salt' => 'dev-salt',
];
