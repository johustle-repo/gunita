<?php
declare(strict_types=1);

namespace Gunita;

/**
 * Gunita API.
 *
 * Only the Next.js server calls this API: every request must carry the shared
 * secret (X-Gunita-Key). Host requests also carry the host's session token
 * (X-Gunita-Session). Every host query is scoped by owner_id; another host's
 * invitation is reported as 404, the same as one that does not exist.
 */
final class App
{
    private const SESSION_TTL = 30 * 86400;
    private const LOGIN_TOKEN_TTL = 15 * 60;
    private const MAX_PHOTOS = 20;
    private const MAX_GUESTS = 1000;
    /** Most people a guest may bring, not counting the guest. */
    private const MAX_CAN_BRING = 19;

    private readonly Db $db;
    private readonly RateLimiter $limiter;

    /** @param array<string,mixed> $config */
    public function __construct(private readonly array $config, ?Db $db = null)
    {
        $this->db = $db ?? new Db($config['db']);
        $this->limiter = new RateLimiter($this->db);
    }

    /** @param array<string,mixed> $config */
    public static function fromConfig(array $config): self
    {
        return new self($config);
    }

    public function handle(Request $request): Response
    {
        try {
            if (!Security::equals((string) $this->config['api_secret'], $request->header('x-gunita-key'))) {
                throw new HttpError(401, 'Unauthorized');
            }
            return $this->route($request);
        } catch (HttpError $e) {
            return Response::json(['error' => $e->getMessage()] + $e->extra, $e->status);
        } catch (\Throwable $e) {
            error_log('[gunita] ' . $e::class . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
            return Response::json(['error' => 'Server error'], 500);
        }
    }

    private function route(Request $r): Response
    {
        $m = $r->method;
        $p = $r->path;
        $seg = '([A-Za-z0-9_-]{1,64})';
        $num = '(\d{1,19})';

        $routes = [
            ['GET', "#^/v1/health$#", fn () => Response::json(['ok' => true])],
            ['GET', "#^/v1/public/invitations/$seg$#", fn ($id) => $this->publicInvitation($id)],
            ['POST', "#^/v1/public/rsvps$#", fn () => $this->submitRsvp($r)],
            ['POST', "#^/v1/public/rsvps/lookup$#", fn () => $this->lookupGuest($r)],
            ['POST', "#^/v1/auth/request-link$#", fn () => $this->requestLink($r)],
            ['POST', "#^/v1/auth/verify$#", fn () => $this->verifyLink($r)],
            ['POST', "#^/v1/auth/logout$#", fn () => $this->logout($r)],
            ['GET', "#^/v1/me$#", fn () => Response::json(['user' => $this->publicUser($this->requireUser($r))])],
            ['GET', "#^/v1/invitations$#", fn () => $this->listInvitations($this->requireUser($r))],
            ['POST', "#^/v1/invitations$#", fn () => $this->createInvitation($r, $this->requireUser($r))],
            ['GET', "#^/v1/invitations/$num$#", fn ($id) => $this->getInvitation($this->requireUser($r), (int) $id)],
            ['PUT', "#^/v1/invitations/$num$#", fn ($id) => $this->saveInvitation($r, $this->requireUser($r), (int) $id)],
            ['DELETE', "#^/v1/invitations/$num$#", fn ($id) => $this->deleteInvitation($this->requireUser($r), (int) $id)],
            ['POST', "#^/v1/invitations/$num/(publish|unpublish|archive)$#", fn ($id, $action) => $this->changeStatus($this->requireUser($r), (int) $id, $action)],
            ['GET', "#^/v1/invitations/$num/rsvps$#", fn ($id) => $this->listRsvps($this->requireUser($r), (int) $id)],
            ['DELETE', "#^/v1/invitations/$num/rsvps/$num$#", fn ($id, $rid) => $this->deleteRsvp($this->requireUser($r), (int) $id, (int) $rid)],
            ['GET', "#^/v1/invitations/$num/guests$#", fn ($id) => $this->listGuests($this->requireUser($r), (int) $id)],
            ['POST', "#^/v1/invitations/$num/guests$#", fn ($id) => $this->importGuests($r, $this->requireUser($r), (int) $id)],
            ['DELETE', "#^/v1/invitations/$num/guests$#", fn ($id) => $this->clearGuests($this->requireUser($r), (int) $id)],
            ['PUT', "#^/v1/invitations/$num/guests/$num$#", fn ($id, $gid) => $this->updateGuest($r, $this->requireUser($r), (int) $id, (int) $gid)],
            ['DELETE', "#^/v1/invitations/$num/guests/$num$#", fn ($id, $gid) => $this->deleteGuest($this->requireUser($r), (int) $id, (int) $gid)],
            ['POST', "#^/v1/invitations/$num/photos$#", fn ($id) => $this->uploadPhoto($r, $this->requireUser($r), (int) $id)],
            ['DELETE', "#^/v1/invitations/$num/photos/$seg$#", fn ($id, $key) => $this->deletePhoto($this->requireUser($r), (int) $id, $key)],
        ];

        $pathMatched = false;
        foreach ($routes as [$method, $pattern, $handler]) {
            if (preg_match($pattern, $p, $matches)) {
                $pathMatched = true;
                if ($method === $m) {
                    return $handler(...array_slice($matches, 1));
                }
            }
        }
        throw new HttpError($pathMatched ? 405 : 404, $pathMatched ? 'Method not allowed' : 'Not found');
    }

    // ------------------------------------------------------------------ auth

    /**
     * Sign-in and sign-up both send an email and always answer 202, so the
     * form never reveals whether an email has an account.
     */
    private function requestLink(Request $r): Response
    {
        $body = $r->json();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        if (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new HttpError(422, 'Invalid email', ['field' => 'email']);
        }
        $intent = ($body['intent'] ?? 'signin') === 'signup' ? 'signup' : 'signin';
        $name = Security::cleanText($body['displayName'] ?? null, 120);
        if ($intent === 'signup' && $name === '') {
            throw new HttpError(422, 'Name is required', ['field' => 'displayName']);
        }
        $ip = $this->ipKey($body['clientIp'] ?? null);
        if (!$this->limiter->hit("login-email:$email", 5, 3600) || !$this->limiter->hit("login-ip:$ip", 20, 3600)) {
            throw new HttpError(429, 'Too many requests');
        }

        $exists = $this->db->one('SELECT id FROM users WHERE email = ?', [$email]) !== null;
        $site = rtrim((string) $this->config['site_url'], '/');
        $mailer = new Mailer($this->config['mail'], (string) $this->config['site_url']);
        try {
            if (!$exists && $intent === 'signin') {
                $mailer->sendNoAccount($email, $site . '/sign-up?email=' . rawurlencode($email));
            } else {
                $token = Security::token();
                $this->db->run(
                    'INSERT INTO login_tokens (email, intent, display_name, token_hash, expires_at, created_at)
                     VALUES (?, ?, ?, ?, ?, ?)',
                    [$email, $exists ? 'signin' : 'signup', $exists ? null : $name, Security::hash($token), Db::now(self::LOGIN_TOKEN_TTL), Db::now()],
                );
                $link = $site . '/auth/verify?token=' . rawurlencode($token);
                if ($exists) {
                    $mailer->sendSignInLink($email, $link, $intent === 'signup');
                } else {
                    $mailer->sendSignUpLink($email, $name, $link);
                }
            }
        } catch (\Throwable $e) {
            error_log('[gunita] auth email failed: ' . $e->getMessage());
            throw new HttpError(503, 'Email could not be sent');
        }
        return Response::json(['ok' => true], 202);
    }

    private function verifyLink(Request $r): Response
    {
        $token = (string) ($r->json()['token'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{43}$/', $token)) {
            throw new HttpError(400, 'Invalid or expired link');
        }
        $hash = Security::hash($token);
        // Single use: only one request can flip used_at.
        $claimed = $this->db->run(
            'UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
            [Db::now(), $hash, Db::now()],
        )->rowCount();
        if ($claimed !== 1) {
            throw new HttpError(400, 'Invalid or expired link');
        }
        $login = $this->db->one('SELECT email, intent, display_name FROM login_tokens WHERE token_hash = ?', [$hash]);
        $email = (string) $login['email'];

        $user = $this->db->one('SELECT * FROM users WHERE email = ?', [$email]);
        $created = false;
        if (!$user) {
            // Accounts are only created from a confirmed sign-up link.
            if ($login['intent'] !== 'signup') {
                throw new HttpError(400, 'Invalid or expired link');
            }
            try {
                $this->db->run(
                    'INSERT INTO users (email, display_name, created_at) VALUES (?, ?, ?)',
                    [$email, $login['display_name'], Db::now()],
                );
                $created = true;
            } catch (\PDOException $e) {
                if (!Db::isDuplicateKey($e)) {
                    throw $e;
                }
            }
            $user = $this->db->one('SELECT * FROM users WHERE email = ?', [$email]);
        }
        $this->db->run('UPDATE users SET last_login_at = ? WHERE id = ?', [Db::now(), $user['id']]);

        $session = Security::token();
        $expires = Db::now(self::SESSION_TTL);
        $this->db->run(
            'INSERT INTO sessions (user_id, token_hash, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)',
            [$user['id'], Security::hash($session), $expires, Db::now(), Db::now()],
        );
        return Response::json([
            'sessionToken' => $session,
            'expiresAt' => str_replace(' ', 'T', $expires) . 'Z',
            'user' => $this->publicUser($user),
            'created' => $created,
        ]);
    }

    private function logout(Request $r): Response
    {
        $token = $r->header('x-gunita-session');
        if ($token) {
            $this->db->run('DELETE FROM sessions WHERE token_hash = ?', [Security::hash($token)]);
        }
        return Response::noContent();
    }

    /** @return array<string,mixed> */
    private function requireUser(Request $r): array
    {
        $token = $r->header('x-gunita-session');
        if (!$token || strlen($token) > 128) {
            throw new HttpError(401, 'Not signed in');
        }
        $user = $this->db->one(
            'SELECT u.*, s.id AS session_id, s.last_seen_at FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > ?',
            [Security::hash($token), Db::now()],
        );
        if (!$user) {
            throw new HttpError(401, 'Not signed in');
        }
        if (strtotime($user['last_seen_at'] . ' UTC') < time() - 3600) {
            $this->db->run('UPDATE sessions SET last_seen_at = ? WHERE id = ?', [Db::now(), $user['session_id']]);
        }
        return $user;
    }

    /** @param array<string,mixed> $user */
    private function publicUser(array $user): array
    {
        return ['email' => $user['email'], 'displayName' => $user['display_name']];
    }

    // ------------------------------------------------------------------ host: invitations

    private function listInvitations(array $user): Response
    {
        $rows = $this->db->all(
            "SELECT i.id, i.public_id, i.status, i.host_names, i.event_date, i.updated_at, i.published_at,
                    JSON_UNQUOTE(JSON_EXTRACT(i.content, '$.eventType')) AS event_type,
                    JSON_UNQUOTE(JSON_EXTRACT(i.content, '$.celebrationName')) AS celebration_name,
                    JSON_UNQUOTE(JSON_EXTRACT(i.content, '$.theme')) AS theme,
                    i.timezone,
                    (SELECT p.file_name FROM invitation_photos p
                      WHERE p.invitation_id = i.id
                      ORDER BY p.photo_key = JSON_UNQUOTE(JSON_EXTRACT(i.content, '$.coverPhotoId')) DESC, p.id
                      LIMIT 1) AS cover_file,
                    COUNT(r.id) AS responses,
                    COALESCE(SUM(CASE WHEN r.attending = 1 THEN r.party_size ELSE 0 END), 0) AS guests_attending
             FROM invitations i LEFT JOIN rsvps r ON r.invitation_id = i.id
             WHERE i.owner_id = ?
             GROUP BY i.id
             ORDER BY i.status = 'archived', i.updated_at DESC",
            [$user['id']],
        );
        return Response::json(['invitations' => array_map(fn ($row) => [
            'id' => (int) $row['id'],
            'publicId' => $row['public_id'],
            'status' => $row['status'],
            'eventType' => $row['event_type'] ?: 'other',
            'celebrationName' => ($row['celebration_name'] ?? 'null') === 'null' ? null : $row['celebration_name'],
            'hostNames' => $row['host_names'],
            'theme' => in_array($row['theme'], ['gunita', 'asul', 'sampaguita', 'rosas', 'ube', 'dagat', 'mangga', 'tisa', 'pilak', 'gabi', 'kape'], true) ? $row['theme'] : 'asul',
            'timezone' => $row['timezone'],
            'coverUrl' => $row['cover_file'] ? $this->uploadUrl($row['cover_file']) : null,
            'eventDate' => $row['event_date'],
            'updatedAt' => self::iso($row['updated_at']),
            'publishedAt' => self::iso($row['published_at']),
            'responses' => (int) $row['responses'],
            'guestsAttending' => (int) $row['guests_attending'],
        ], $rows)]);
    }

    private function createInvitation(Request $r, array $user): Response
    {
        $content = $this->contentFromBody($r);
        $errors = ContentValidator::validate($content, 'draft');
        if ($errors) {
            throw new HttpError(422, 'Invalid content', ['errors' => $errors]);
        }
        $count = (int) $this->db->one('SELECT COUNT(*) AS n FROM invitations WHERE owner_id = ?', [$user['id']])['n'];
        if ($count >= 50) {
            throw new HttpError(429, 'Invitation limit reached');
        }
        $content->photos = [];
        $columns = self::columns($content);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $publicId = Security::publicId();
            try {
                $this->db->run(
                    'INSERT INTO invitations (owner_id, public_id, status, content, host_names, event_date, timezone,
                        rsvp_enabled, rsvp_deadline, party_size_limit, created_at, updated_at)
                     VALUES (?, ?, \'draft\', ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [$user['id'], $publicId, self::encode($content), ...$columns, Db::now(), Db::now()],
                );
                return $this->getInvitation($user, $this->db->lastId(), 201);
            } catch (\PDOException $e) {
                if (!Db::isDuplicateKey($e)) {
                    throw $e;
                }
            }
        }
        throw new HttpError(500, 'Could not allocate a public id');
    }

    private function getInvitation(array $user, int $id, int $status = 200): Response
    {
        $row = $this->ownedInvitation($user, $id);
        return Response::json(['invitation' => $this->hostView($row)], $status);
    }

    private function saveInvitation(Request $r, array $user, int $id): Response
    {
        $row = $this->ownedInvitation($user, $id);
        $version = $r->json()['version'] ?? null;
        if (!is_int($version)) {
            throw new HttpError(422, 'version is required');
        }
        $content = $this->contentFromBody($r);
        $errors = ContentValidator::validate($content, 'draft');
        if ($errors) {
            throw new HttpError(422, 'Invalid content', ['errors' => $errors]);
        }
        // A published invitation must stay publishable after each save.
        if ($row['status'] === 'published') {
            $errors = ContentValidator::validate($content, 'publish');
            if ($errors) {
                throw new HttpError(422, 'Published invitations need all required details', ['errors' => $errors]);
            }
        }
        $content = $this->withServerPhotos($id, $content);
        $updated = $this->db->run(
            'UPDATE invitations SET content = ?, host_names = ?, event_date = ?, timezone = ?, rsvp_enabled = ?,
                rsvp_deadline = ?, party_size_limit = ?, version = version + 1, updated_at = ?
             WHERE id = ? AND owner_id = ? AND version = ?',
            [self::encode($content), ...self::columns($content), Db::now(), $id, $user['id'], $version],
        )->rowCount();
        if ($updated !== 1) {
            $current = $this->ownedInvitation($user, $id);
            throw new HttpError(409, 'This invitation was changed elsewhere', ['version' => (int) $current['version']]);
        }
        return $this->getInvitation($user, $id);
    }

    private function changeStatus(array $user, int $id, string $action): Response
    {
        $row = $this->ownedInvitation($user, $id);
        if ($action === 'publish') {
            $content = json_decode($row['content'], false, 512, JSON_THROW_ON_ERROR);
            $errors = ContentValidator::validate($content, 'publish');
            if ($errors) {
                throw new HttpError(422, 'Missing required details', ['errors' => $errors]);
            }
            $this->db->run(
                "UPDATE invitations SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ?
                 WHERE id = ? AND owner_id = ?",
                [Db::now(), Db::now(), $id, $user['id']],
            );
        } else {
            $status = $action === 'archive' ? 'archived' : 'draft';
            $this->db->run(
                'UPDATE invitations SET status = ?, updated_at = ? WHERE id = ? AND owner_id = ?',
                [$status, Db::now(), $id, $user['id']],
            );
        }
        return $this->getInvitation($user, $id);
    }

    private function deleteInvitation(array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $files = $this->db->all('SELECT file_name FROM invitation_photos WHERE invitation_id = ?', [$id]);
        $this->db->run('DELETE FROM invitations WHERE id = ? AND owner_id = ?', [$id, $user['id']]);
        foreach ($files as $file) {
            @unlink($this->uploadPath($file['file_name']));
        }
        return Response::noContent();
    }

    // ------------------------------------------------------------------ host: RSVPs

    private function listRsvps(array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $rows = $this->db->all(
            'SELECT id, guest_id, guest_name, attending, party_size, companions, contact, message, created_at
             FROM rsvps WHERE invitation_id = ? ORDER BY created_at DESC, id DESC',
            [$id],
        );
        return Response::json(['rsvps' => array_map(fn ($row) => [
            'id' => (int) $row['id'],
            'guestName' => $row['guest_name'],
            'attending' => (bool) $row['attending'],
            'partySize' => (int) $row['party_size'],
            'companions' => $row['companions'] === null ? [] : json_decode($row['companions'], true),
            'contact' => $row['contact'],
            'message' => $row['message'],
            'onGuestList' => $row['guest_id'] !== null,
            'createdAt' => self::iso($row['created_at']),
        ], $rows)]);
    }

    private function deleteRsvp(array $user, int $id, int $rsvpId): Response
    {
        $this->ownedInvitation($user, $id);
        $deleted = $this->db->run('DELETE FROM rsvps WHERE id = ? AND invitation_id = ?', [$rsvpId, $id])->rowCount();
        if ($deleted !== 1) {
            throw new HttpError(404, 'Not found');
        }
        return Response::noContent();
    }

    // ------------------------------------------------------------------ host: guest list

    private function listGuests(array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $rows = $this->db->all(
            'SELECT g.id, g.name, g.can_bring, r.attending, r.party_size
             FROM guests g LEFT JOIN rsvps r ON r.guest_id = g.id
             WHERE g.invitation_id = ? ORDER BY g.name, g.id',
            [$id],
        );
        return Response::json(['guests' => array_map(fn ($row) => [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'canBring' => (int) $row['can_bring'],
            'response' => $row['attending'] === null ? null : [
                'attending' => (bool) $row['attending'],
                'partySize' => (int) $row['party_size'],
            ],
        ], $rows)]);
    }

    /**
     * Adds guests to the list. A name already on it gets the new number, so
     * the host can upload a corrected list again. Nothing is saved when any
     * row is invalid.
     */
    private function importGuests(Request $r, array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $input = $r->json()['guests'] ?? null;
        if (!is_array($input) || !array_is_list($input) || $input === []) {
            throw new HttpError(422, 'No guests to add');
        }
        if (count($input) > self::MAX_GUESTS) {
            throw new HttpError(422, 'Guest list limit reached', ['limit' => self::MAX_GUESTS]);
        }
        $guests = [];
        $repeated = [];
        foreach ($input as $i => $row) {
            $name = Security::cleanText(is_array($row) ? $row['name'] ?? null : null, 120);
            $key = GuestName::key($name);
            $canBring = self::canBring(is_array($row) ? $row['canBring'] ?? null : null);
            if ($key === '' || $canBring === null) {
                throw new HttpError(422, 'Invalid guest', ['row' => $i]);
            }
            if (isset($guests[$key])) {
                $repeated[] = $name;
            }
            $guests[$key] = [$name, $canBring];
        }

        $known = array_column($this->db->all('SELECT name_key FROM guests WHERE invitation_id = ?', [$id]), 'name_key', 'name_key');
        $added = count(array_diff_key($guests, $known));
        if (count($known) + $added > self::MAX_GUESTS) {
            throw new HttpError(422, 'Guest list limit reached', ['limit' => self::MAX_GUESTS]);
        }
        $pdo = $this->db->pdo();
        $pdo->beginTransaction();
        try {
            $insert = $pdo->prepare(
                'INSERT INTO guests (invitation_id, name, name_key, loose_key, can_bring, created_at) VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE name = VALUES(name), can_bring = VALUES(can_bring)',
            );
            foreach ($guests as $key => [$name, $canBring]) {
                $insert->execute([$id, $name, (string) $key, GuestName::looseKey($name), $canBring, Db::now()]);
            }
            $this->linkResponses($id);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        return Response::json(['added' => $added, 'updated' => count($guests) - $added, 'repeated' => $repeated]);
    }

    /**
     * Connects responses without a guest (sent before the list was uploaded,
     * or whose guest was removed) to guests of the same name, so nobody is
     * counted twice. The newest response wins.
     */
    private function linkResponses(int $id): void
    {
        $rows = $this->db->all(
            'SELECT id, guest_name FROM rsvps WHERE invitation_id = ? AND guest_id IS NULL ORDER BY created_at DESC, id DESC',
            [$id],
        );
        foreach ($rows as $row) {
            $guest = $this->findGuest($id, $row['guest_name']);
            if ($guest && !$this->db->one('SELECT id FROM rsvps WHERE guest_id = ?', [$guest['id']])) {
                $this->db->run('UPDATE rsvps SET guest_id = ? WHERE id = ?', [$guest['id'], $row['id']]);
            }
        }
    }

    private function updateGuest(Request $r, array $user, int $id, int $guestId): Response
    {
        $this->ownedInvitation($user, $id);
        $canBring = self::canBring($r->json()['canBring'] ?? null);
        if ($canBring === null) {
            throw new HttpError(422, 'Invalid guest');
        }
        if (!$this->db->one('SELECT id FROM guests WHERE id = ? AND invitation_id = ?', [$guestId, $id])) {
            throw new HttpError(404, 'Not found');
        }
        $this->db->run('UPDATE guests SET can_bring = ? WHERE id = ? AND invitation_id = ?', [$canBring, $guestId, $id]);
        return Response::noContent();
    }

    private function deleteGuest(array $user, int $id, int $guestId): Response
    {
        $this->ownedInvitation($user, $id);
        if ($this->db->run('DELETE FROM guests WHERE id = ? AND invitation_id = ?', [$guestId, $id])->rowCount() !== 1) {
            throw new HttpError(404, 'Not found');
        }
        return Response::noContent();
    }

    private function clearGuests(array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $this->db->run('DELETE FROM guests WHERE invitation_id = ?', [$id]);
        return Response::noContent();
    }

    private static function canBring(mixed $value): ?int
    {
        return is_int($value) && $value >= 0 && $value <= self::MAX_CAN_BRING ? $value : null;
    }

    // ------------------------------------------------------------------ host: photos

    private function uploadPhoto(Request $r, array $user, int $id): Response
    {
        $this->ownedInvitation($user, $id);
        $count = (int) $this->db->one('SELECT COUNT(*) AS n FROM invitation_photos WHERE invitation_id = ?', [$id])['n'];
        if ($count >= self::MAX_PHOTOS) {
            throw new HttpError(422, 'Photo limit reached');
        }
        $file = $r->files['file'] ?? null;
        if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp_name'])) {
            throw new HttpError(422, 'No photo uploaded');
        }
        $saved = (new Images($this->config['uploads']))->store($file['tmp_name']);

        $key = 'p' . substr(Security::token(9), 0, 11);
        $this->db->run(
            'INSERT INTO invitation_photos (invitation_id, photo_key, file_name, mime, bytes, width, height, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$id, $key, $saved['fileName'], $saved['mime'], $saved['bytes'], $saved['width'], $saved['height'], Db::now()],
        );
        return Response::json(['photo' => [
            'id' => $key,
            'url' => $this->uploadUrl($saved['fileName']),
            'width' => $saved['width'],
            'height' => $saved['height'],
        ]], 201);
    }

    private function deletePhoto(array $user, int $id, string $key): Response
    {
        $this->ownedInvitation($user, $id);
        $photo = $this->db->one('SELECT file_name FROM invitation_photos WHERE invitation_id = ? AND photo_key = ?', [$id, $key]);
        if (!$photo) {
            throw new HttpError(404, 'Not found');
        }
        $this->db->run('DELETE FROM invitation_photos WHERE invitation_id = ? AND photo_key = ?', [$id, $key]);
        @unlink($this->uploadPath($photo['file_name']));
        return Response::noContent();
    }

    // ------------------------------------------------------------------ public

    private function publicInvitation(string $publicId): Response
    {
        $row = $this->db->one(
            "SELECT id, public_id, content FROM invitations WHERE public_id = ? AND status = 'published'",
            [$publicId],
        );
        if (!$row) {
            throw new HttpError(404, 'Not found');
        }
        $content = $this->withServerPhotos((int) $row['id'], json_decode($row['content'], false, 512, JSON_THROW_ON_ERROR));
        // A private venue: no address, map pin or map link (which would reveal
        // the exact spot) for guests.
        if (($content->showAddress ?? true) === false) {
            unset($content->venueAddress, $content->venueLocation, $content->mapUrl, $content->receptionAddress, $content->receptionLocation, $content->receptionMapUrl);
            foreach ($content->sections ?? [] as $section) {
                if (($section->type ?? '') !== 'map' || !isset($section->content->venues) || !is_array($section->content->venues)) {
                    continue;
                }
                foreach ($section->content->venues as $venue) {
                    unset($venue->address, $venue->location, $venue->mapUrl);
                }
            }
        }
        unset($content->showAddress);
        $content->publicId = $row['public_id'];
        return Response::json(['invitation' => $content]);
    }

    /**
     * The published invitation a guest is answering, or an error.
     * @return array<string,mixed>
     */
    private function rsvpInvitation(string $publicId): array
    {
        if (!preg_match('/^[A-Za-z0-9_-]{22}$/', $publicId)) {
            throw new HttpError(400, 'Invalid request');
        }
        $invitation = $this->db->one(
            "SELECT id, timezone, rsvp_enabled, rsvp_deadline, party_size_limit,
                    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(content, '$.rsvp.guestListOnly')) = 'true', 0) AS guest_list_only
             FROM invitations WHERE public_id = ? AND status = 'published'",
            [$publicId],
        );
        if (!$invitation) {
            throw new HttpError(404, 'Not found');
        }
        return $invitation;
    }

    private static function requireRsvpOpen(array $invitation): void
    {
        if (!$invitation['rsvp_enabled'] || self::deadlinePassed($invitation['rsvp_deadline'], $invitation['timezone'])) {
            throw new HttpError(409, 'RSVP is closed for this invitation.', ['code' => 'closed']);
        }
    }

    /**
     * Guest-list invitations: checks the typed name before showing the form,
     * and tells the guest how many people their party may have. It answers
     * only about that one name and never returns names from the list.
     */
    private function lookupGuest(Request $r): Response
    {
        $body = $r->json();
        $invitation = $this->rsvpInvitation((string) ($body['publicId'] ?? ''));
        $ip = $this->ipKey($body['clientIp'] ?? null);
        if (!$this->limiter->hit("lookup-ip:$ip:{$invitation['id']}", 20, 600) || !$this->limiter->hit("lookup-inv:{$invitation['id']}", 600, 3600)) {
            throw new HttpError(429, 'Too many attempts. Please try again later.');
        }
        self::requireRsvpOpen($invitation);
        if (!$invitation['guest_list_only']) {
            return Response::json(['maxParty' => (int) $invitation['party_size_limit']]);
        }
        $guest = $this->findGuest((int) $invitation['id'], Security::cleanText($body['guestName'] ?? null, 120))
            ?? throw self::notInvited();
        if ($this->db->one('SELECT id FROM rsvps WHERE guest_id = ?', [$guest['id']])) {
            throw self::alreadyResponded();
        }
        return Response::json(['maxParty' => (int) $guest['can_bring'] + 1]);
    }

    private function submitRsvp(Request $r): Response
    {
        $body = $r->json();
        $key = strtolower((string) ($body['idempotencyKey'] ?? ''));
        if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $key)) {
            throw new HttpError(400, 'Invalid request');
        }
        $invitation = $this->rsvpInvitation((string) ($body['publicId'] ?? ''));

        $ip = $this->ipKey($body['clientIp'] ?? null);
        if (!$this->limiter->hit("rsvp-ip:$ip:{$invitation['id']}", 10, 600) || !$this->limiter->hit("rsvp-inv:{$invitation['id']}", 300, 3600)) {
            throw new HttpError(429, 'Too many responses. Please try again later.');
        }

        // Honeypot filled: answer like a success, store nothing.
        if (trim((string) ($body['website'] ?? '')) !== '') {
            return Response::json(['ok' => true], 201);
        }
        self::requireRsvpOpen($invitation);

        $name = Security::cleanText($body['guestName'] ?? null, 120);
        $listOnly = (bool) $invitation['guest_list_only'];
        $guest = $name === '' ? null : $this->findGuest((int) $invitation['id'], $name);
        if ($listOnly && $name !== '') {
            if (!$guest) {
                throw self::notInvited();
            }
            $name = $guest['name'];
        }
        $attending = $body['attending'] ?? null;
        $limit = $listOnly && $guest ? (int) $guest['can_bring'] + 1 : (int) $invitation['party_size_limit'];
        $partySize = $body['partySize'] ?? null;
        $errors = [];
        if ($name === '') {
            $errors['guestName'] = 'Required';
        }
        if (!is_bool($attending)) {
            $errors['attending'] = 'Required';
        }
        if ($attending === true && (!is_int($partySize) || $partySize < 1 || $partySize > $limit)) {
            $errors['partySize'] = "Must be 1 to $limit";
        }
        // Names of the people coming along: required, one per extra seat.
        $companions = $attending === true ? ($body['companions'] ?? []) : [];
        if (!is_array($companions) || array_filter($companions, static fn ($c) => !is_string($c))) {
            $errors['companions'] = 'Invalid names';
        } else {
            $companions = array_values(array_filter(
                array_map(static fn ($c) => Security::cleanText($c, 120), $companions),
                static fn ($c) => $c !== '',
            ));
            if ($attending === true && !isset($errors['partySize']) && count($companions) !== $partySize - 1) {
                $errors['companions'] = 'One name per companion';
            }
        }
        if ($errors) {
            throw new HttpError(422, 'Invalid RSVP', ['errors' => $errors]);
        }
        $contact = Security::cleanText($body['contact'] ?? null, 120) ?: null;
        $message = Security::cleanText($body['message'] ?? null, 500, true) ?: null;

        $insert = fn (?int $guestId) => $this->db->run(
            'INSERT INTO rsvps (invitation_id, guest_id, idempotency_key, guest_name, attending, party_size, companions, contact, message, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$invitation['id'], $guestId, $key, $name, $attending ? 1 : 0, $attending ? $partySize : 0,
                $companions ? json_encode($companions, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) : null, $contact, $message, Db::now()],
        );
        try {
            $insert($guest ? (int) $guest['id'] : null);
        } catch (\PDOException $e) {
            if (!Db::isDuplicateKey($e)) {
                throw $e;
            }
            // Same form submitted again (double click / retry): already recorded.
            if ($this->db->one('SELECT id FROM rsvps WHERE invitation_id = ? AND idempotency_key = ?', [$invitation['id'], $key])) {
                return Response::json(['ok' => true, 'duplicate' => true]);
            }
            // Otherwise this guest has a response already.
            if ($listOnly) {
                throw self::alreadyResponded();
            }
            $insert(null);
        }
        return Response::json(['ok' => true], 201);
    }

    /**
     * The listed guest with this name. Without an exact match, middle
     * initials and titles are ignored, as long as only one guest fits.
     * @return array<string,mixed>|null
     */
    private function findGuest(int $invitationId, string $name): ?array
    {
        $key = GuestName::key($name);
        if ($key === '') {
            return null;
        }
        $exact = $this->db->one('SELECT id, name, can_bring FROM guests WHERE invitation_id = ? AND name_key = ?', [$invitationId, $key]);
        if ($exact) {
            return $exact;
        }
        $similar = $this->db->all(
            'SELECT id, name, can_bring FROM guests WHERE invitation_id = ? AND loose_key = ? LIMIT 2',
            [$invitationId, GuestName::looseKey($name)],
        );
        return count($similar) === 1 ? $similar[0] : null;
    }

    private static function notInvited(): HttpError
    {
        return new HttpError(403, 'Not on the guest list', ['code' => 'not_invited']);
    }

    private static function alreadyResponded(): HttpError
    {
        return new HttpError(409, 'Already responded', ['code' => 'already_responded']);
    }

    // ------------------------------------------------------------------ helpers

    /** @return array<string,mixed> */
    private function ownedInvitation(array $user, int $id): array
    {
        $row = $this->db->one('SELECT * FROM invitations WHERE id = ? AND owner_id = ?', [$id, $user['id']]);
        if (!$row) {
            throw new HttpError(404, 'Not found');
        }
        return $row;
    }

    /** @return array<string,mixed> */
    private function hostView(array $row): array
    {
        $content = $this->withServerPhotos((int) $row['id'], json_decode($row['content'], false, 512, JSON_THROW_ON_ERROR));
        return [
            'id' => (int) $row['id'],
            'publicId' => $row['public_id'],
            'status' => $row['status'],
            'version' => (int) $row['version'],
            'content' => $content,
            'createdAt' => self::iso($row['created_at']),
            'updatedAt' => self::iso($row['updated_at']),
            'publishedAt' => self::iso($row['published_at']),
        ];
    }

    private function contentFromBody(Request $r): object
    {
        // Decode as objects so {} stays an object (JSON Schema distinguishes it from []).
        try {
            $body = json_decode($r->body, false, 64, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new HttpError(400, 'Invalid JSON');
        }
        if (!is_object($body) || !isset($body->content) || !is_object($body->content)) {
            throw new HttpError(422, 'content is required');
        }
        return $body->content;
    }

    /**
     * Photo URLs always come from the server: entries that do not match an
     * uploaded photo of this invitation are dropped, so content cannot point
     * guests at arbitrary images.
     */
    private function withServerPhotos(int $invitationId, object $content): object
    {
        $uploaded = [];
        foreach ($this->db->all('SELECT photo_key, file_name FROM invitation_photos WHERE invitation_id = ?', [$invitationId]) as $row) {
            $uploaded[$row['photo_key']] = $this->uploadUrl($row['file_name']);
        }
        $photos = [];
        foreach (is_array($content->photos ?? null) ? $content->photos : [] as $photo) {
            if (is_object($photo) && isset($photo->id, $uploaded[$photo->id])) {
                $photo->url = $uploaded[$photo->id];
                $photos[] = $photo;
            }
        }
        $content->photos = $photos;
        return $content;
    }

    /** @return list<mixed> host_names, event_date, timezone, rsvp_enabled, rsvp_deadline, party_size_limit */
    private static function columns(object $content): array
    {
        return [
            mb_substr((string) ($content->hostNames ?? ''), 0, 120),
            isset($content->eventDate) ? (string) $content->eventDate : null,
            (string) ($content->timezone ?? 'Asia/Manila'),
            !empty($content->rsvp->enabled) ? 1 : 0,
            isset($content->rsvp->deadline) ? (string) $content->rsvp->deadline : null,
            (int) ($content->rsvp->partySizeLimit ?? 2),
        ];
    }

    private static function deadlinePassed(?string $deadline, string $timezone): bool
    {
        if ($deadline === null) {
            return false;
        }
        $end = new \DateTimeImmutable($deadline . ' 23:59:59', new \DateTimeZone($timezone));
        return time() > $end->getTimestamp();
    }

    private function ipKey(mixed $ip): string
    {
        $ip = is_string($ip) && filter_var($ip, FILTER_VALIDATE_IP) ? $ip : 'unknown';
        return Security::keyed($ip, (string) $this->config['ip_salt']);
    }

    private function uploadUrl(string $fileName): string
    {
        return rtrim((string) $this->config['uploads']['base_url'], '/') . '/' . $fileName;
    }

    private function uploadPath(string $fileName): string
    {
        return rtrim((string) $this->config['uploads']['dir'], '/') . '/' . basename($fileName);
    }

    private static function encode(object $content): string
    {
        return json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    private static function iso(?string $datetime): ?string
    {
        return $datetime === null ? null : str_replace(' ', 'T', $datetime) . 'Z';
    }
}
