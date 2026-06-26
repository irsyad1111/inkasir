<?php
header('Content-Type: text/html');
require __DIR__.'/../vendor/autoload.php';
$app = require_once __DIR__.'/../bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

echo "<h3>Laravel Path Diagnostics:</h3>";
echo "<b>base_path():</b> " . base_path() . "<br>";
echo "<b>storage_path():</b> " . storage_path() . "<br>";
echo "<b>public_path():</b> " . public_path() . "<br>";
echo "<b>storage_path('app/public'):</b> " . storage_path('app/public') . "<br>";

$appLogo = \App\Models\SystemSetting::getVal('app_logo');
echo "<b>app_logo value in DB:</b> " . var_export($appLogo, true) . "<br>";
if ($appLogo) {
    $filePath = storage_path('app/public/' . $appLogo);
    echo "<b>app_logo absolute path:</b> " . $filePath . "<br>";
    echo "<b>app_logo exists:</b> " . (file_exists($filePath) ? 'Yes' : 'No') . "<br>";
    echo "<b>app_logo is readable:</b> " . (is_readable($filePath) ? 'Yes' : 'No') . "<br>";
    if (file_exists($filePath)) {
        echo "<b>Permission:</b> " . substr(sprintf('%o', fileperms($filePath)), -4) . "<br>";
    }
}
?>
