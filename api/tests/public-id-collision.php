<?php
// Run inside the api container:  php tests/public-id-collision.php
// Forces the first generated public id to collide with an existing one and
// checks that invitation creation retries with a fresh id.
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use Gunita\{App, Db, Request, Security};

$config = gunita_config();
$db = new Db($config['db']);

$email = 'collision-' . bin2hex(random_bytes(4)) . '@test.local';
$db->run('INSERT INTO users (email, created_at) VALUES (?, ?)', [$email, Db::now()]);
$userId = $db->lastId();
$session = Security::token();
$db->run('INSERT INTO sessions (user_id, token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
    [$userId, Security::hash($session), Db::now(3600), Db::now(), Db::now()]);

$taken = Security::token(16);
$db->run("INSERT INTO invitations (owner_id, public_id, content, created_at, updated_at) VALUES (?, ?, '{}', ?, ?)",
    [$userId, $taken, Db::now(), Db::now()]);

$fresh = Security::token(16);
$queue = [$taken, $fresh];
Security::$publicIdSource = static function () use (&$queue) { return array_shift($queue); };

$content = '{"eventType":"wedding","hostNames":"","rsvp":{"enabled":true},"sections":[]}';
$request = new Request('POST', '/v1/invitations', [
    'x-gunita-key' => $config['api_secret'],
    'x-gunita-session' => $session,
], '{"content":' . $content . '}');
$response = (new App($config, $db))->handle($request);
$body = json_decode($response->body, true);

$ok = $response->status === 201 && ($body['invitation']['publicId'] ?? null) === $fresh && $queue === [];
echo $ok ? "PASS collision retried with a fresh public id\n" : "FAIL status={$response->status} body={$response->body}\n";
$db->run('DELETE FROM users WHERE id = ?', [$userId]);
exit($ok ? 0 : 1);
