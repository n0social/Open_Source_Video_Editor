fn main() {
    let target = std::env::var("TARGET").expect("TARGET is set by Cargo");
    println!("cargo:rustc-env=CLIPCRAFT_TARGET_TRIPLE={target}");
    tauri_build::build()
}
