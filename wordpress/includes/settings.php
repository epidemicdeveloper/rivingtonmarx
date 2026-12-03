<?php

namespace Rivington\Headless;

const CONFIG_OPTION = 'rivington_headless_config';

function configured_value(string $key): string {
    $environment_names = [
        'frontend' => 'RIVINGTON_FRONTEND_URL',
        'webhook' => 'RIVINGTON_REVALIDATION_SECRET',
        'preview' => 'RIVINGTON_PREVIEW_SECRET',
    ];
    $name = $environment_names[$key];
    if (defined($name)) {
        return (string) constant($name);
    }
    $environment = getenv($name);
    if ($environment !== false && $environment !== '') {
        return $environment;
    }

    $saved = get_option(CONFIG_OPTION, []);
    $value = (string) ($saved[$key] ?? '');
    return $key === 'frontend' ? $value : open_secret($value);
}

function settings_crypto_key(): string {
    return hash('sha256', wp_salt('auth') . wp_salt('secure_auth') . 'rivington-headless-settings', true);
}

function seal_secret(string $secret): string {
    if (!function_exists('openssl_encrypt')) {
        throw new \RuntimeException('Enable PHP OpenSSL or configure secrets as server constants.');
    }
    $iv = random_bytes(12);
    $tag = '';
    $ciphertext = openssl_encrypt($secret, 'aes-256-gcm', settings_crypto_key(), OPENSSL_RAW_DATA, $iv, $tag);
    if ($ciphertext === false) {
        throw new \RuntimeException('The secret could not be sealed.');
    }
    return base64_encode($iv . $tag . $ciphertext);
}

function open_secret(string $sealed): string {
    $bytes = base64_decode($sealed, true);
    if ($bytes === false || strlen($bytes) < 29 || !function_exists('openssl_decrypt')) {
        return '';
    }
    return (string) openssl_decrypt(substr($bytes, 28), 'aes-256-gcm', settings_crypto_key(), OPENSSL_RAW_DATA, substr($bytes, 0, 12), substr($bytes, 12, 16));
}
