<?php
declare(strict_types=1);

namespace Gunita;

use PHPMailer\PHPMailer\PHPMailer;

final class Mailer
{
    /**
     * @param array<string,mixed> $config SMTP settings
     * @param string $siteUrl public website, used for the logo image
     */
    public function __construct(private readonly array $config, private readonly string $siteUrl = '')
    {
    }

    public function sendSignInLink(string $to, string $link, bool $alreadyHadAccount = false): void
    {
        $intro = $alreadyHadAccount
            ? 'You already have a Gunita account with this email, so this link signs you in.'
            : 'Use the button below to sign in to Gunita.';
        $this->send($to, 'Your Gunita sign-in link', [$intro, 'The link works once and expires in 15 minutes.'], 'Sign in', $link);
    }

    public function sendSignUpLink(string $to, string $name, string $link): void
    {
        $this->send($to, 'Confirm your new Gunita account', [
            "Hi $name, welcome to Gunita!",
            'Confirm your email to finish creating your account. The link works once and expires in 15 minutes.',
        ], 'Confirm and create account', $link);
    }

    public function sendNoAccount(string $to, string $signUpUrl): void
    {
        $this->send($to, 'No Gunita account for this email yet', [
            'Someone (hopefully you) tried to sign in to Gunita with this email, but there is no account for it yet.',
            'You can create a free account in a minute.',
        ], 'Create an account', $signUpUrl);
    }

    /** Logo and name; if the email app blocks images, the name still shows. */
    private function header(): string
    {
        $name = '<span style="font-family:Georgia,serif;font-size:24px;letter-spacing:2px;color:#09414c;vertical-align:middle">Gunita</span>';
        if ($this->siteUrl === '') {
            return '<p style="margin:24px 0">' . $name . '</p>';
        }
        $logo = htmlspecialchars(rtrim($this->siteUrl, '/') . '/brand/icon-192.png', ENT_QUOTES, 'UTF-8');
        return '<p style="margin:24px 0"><img src="' . $logo . '" width="40" height="40" alt="" '
            . 'style="border-radius:9px;vertical-align:middle;margin-right:10px">' . $name . '</p>';
    }

    /** @param list<string> $paragraphs plain text; escaped here */
    private function send(string $to, string $subject, array $paragraphs, string $buttonLabel, string $link): void
    {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host = (string) $this->config['host'];
        $mail->Port = (int) $this->config['port'];
        $encryption = (string) ($this->config['encryption'] ?? '');
        if ($encryption === '') {
            $mail->SMTPAuth = false;
            $mail->SMTPSecure = '';
            $mail->SMTPAutoTLS = false;
        } else {
            $mail->SMTPAuth = true;
            $mail->SMTPSecure = $encryption === 'ssl' ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
            $mail->Username = (string) $this->config['username'];
            $mail->Password = (string) $this->config['password'];
        }
        $mail->CharSet = 'UTF-8';
        $mail->setFrom((string) $this->config['from_email'], (string) $this->config['from_name']);
        $mail->addAddress($to);
        $mail->Subject = $subject;

        $e = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
        $html = '';
        foreach ($paragraphs as $p) {
            $html .= '<p style="line-height:1.5">' . $e($p) . '</p>';
        }
        $footer = "If you didn't request this, you can ignore this email.";
        $mail->isHTML(true);
        $mail->Body = '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1d232d">'
            . $this->header() . $html
            . '<p style="margin:28px 0"><a href="' . $e($link) . '" style="background:#1d232d;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">'
            . $e($buttonLabel) . '</a></p>'
            . '<p style="font-size:13px;color:#4a5260">' . $e($footer) . '</p></div>';
        $mail->AltBody = implode("\n\n", $paragraphs) . "\n\n$buttonLabel: $link\n\n$footer";
        $mail->send();
    }
}
