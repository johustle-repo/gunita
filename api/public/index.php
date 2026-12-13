<?php
declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

Gunita\App::fromConfig(gunita_config())->handle(Gunita\Request::fromGlobals())->send();
