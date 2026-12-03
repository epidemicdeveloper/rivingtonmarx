<?php

// Router for a disposable WordPress install served by PHP's built-in HTTP server.
$root = getenv('RIVINGTON_TEST_WP_ROOT');
if (!$root || !is_file($root . '/index.php')) {
    http_response_code(500);
    exit('Set RIVINGTON_TEST_WP_ROOT to the isolated WordPress directory.');
}

$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
if ($path !== '/' && is_file($root . $path)) {
    return false;
}

$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['PHP_SELF'] = '/index.php';
require $root . '/index.php';
