<?php
include "config.php";

if ($_SERVER["REQUEST_METHOD"] === "POST") {

    $nama     = mysqli_real_escape_string($conn, $_POST['nama']);
    $email    = mysqli_real_escape_string($conn, $_POST['email']);
    $address  = mysqli_real_escape_string($conn, $_POST['address']);
    $no_hp    = mysqli_real_escape_string($conn, $_POST['no_hp']);
    $password = password_hash($_POST['password'], PASSWORD_DEFAULT);

    // Cek email apakah sudah dipakai
    $check = mysqli_query($conn, "SELECT * FROM users WHERE email='$email'");
    
    if (mysqli_num_rows($check) > 0) {
        echo "<script>alert('Email sudah terdaftar!'); window.location='register.html';</script>";
        exit;
    }

    // Simpan data user baru
    $save = mysqli_query($conn, 
        "INSERT INTO users (nama, email, password, role, address, no_hp)
         VALUES ('$nama', '$email', '$password', 'User', '$address', '$no_hp')"
    );

    if ($save) {
        echo "<script>alert('Registrasi berhasil! Silakan login.'); window.location='login.html';</script>";
    } else {
        echo "<script>alert('Gagal menyimpan data!'); window.location='register.html';</script>";
    }
}
?>
