#[tauri::command]
async fn inspect(text: String) -> Result<usize, String> {
    tauri::async_runtime::spawn_blocking(move || queue_core::count_open(&text))
        .await.map_err(|error| error.to_string())?
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![inspect])
        .run(tauri::generate_context!())
        .expect("could not start Queue Inspector");
}
