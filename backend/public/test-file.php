<?php
header('Content-Type: text/html');
$file = __DIR__ . '/../storage/app/public/system/ZqNjuzJeILG7M2QHLhaf43mGaAZ7IvQlu5vJ4sI9.png';
echo "<h3>Diagnostik File Logo:</h3>";
echo "<b>Lokasi File:</b> " . ($file) . "<br>";
echo "<b>Path Absolut:</b> " . (realpath($file) ?: 'Tidak ditemukan/Tidak diizinkan') . "<br>";
echo "<b>File Ada:</b> " . (file_exists($file) ? 'Ya <span style="color:green">✔</span>' : 'Tidak <span style="color:red">✘</span>') . "<br>";
echo "<b>Bisa Dibaca PHP:</b> " . (is_readable($file) ? 'Ya <span style="color:green">✔</span>' : 'Tidak <span style="color:red">✘</span>') . "<br>";
if (file_exists($file)) {
    echo "<b>Permission File:</b> " . substr(sprintf('%o', fileperms($file)), -4) . "<br>";
    echo "<b>Owner UID File:</b> " . fileowner($file) . "<br>";
}
echo "<b>User PHP Saat Ini:</b> " . get_current_user() . "<br>";
echo "<b>UID Proses PHP:</b> " . posix_getuid() . " (" . posix_getpwuid(posix_getuid())['name'] . ")<br>";
?>
