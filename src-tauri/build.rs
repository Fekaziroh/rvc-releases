fn main() {
    // número da compilação publicada (o publicar.ps1 põe a hora): avisa quando a mesma versão foi publicada de novo
    println!("cargo:rerun-if-env-changed=RVC_BUILD");
    tauri_build::build()
}
