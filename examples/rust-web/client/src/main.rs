use gloo_net::http::Request;
use leptos::{prelude::*, task::spawn_local};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Clone)]
struct Note { id: i64, title: String }

#[derive(Serialize)]
struct Draft { title: String }

async fn load() -> Result<Vec<Note>, String> {
    let response = Request::get("/api/notes").send().await.map_err(|e| e.to_string())?;
    if !response.ok() { return Err(format!("讀取失敗 ({})", response.status())); }
    response.json().await.map_err(|e| e.to_string())
}

async fn save(title: String) -> Result<(), String> {
    let response = Request::post("/api/notes").json(&Draft { title })
        .map_err(|e| e.to_string())?.send().await.map_err(|e| e.to_string())?;
    if !response.ok() { return Err(format!("新增失敗 ({})", response.status())); }
    Ok(())
}

#[component]
fn App() -> impl IntoView {
    let title = RwSignal::new(String::new());
    let notes = RwSignal::new(Vec::<Note>::new());
    let busy = RwSignal::new(true);
    let status = RwSignal::new(String::from("讀取中"));

    let reload = move || spawn_local(async move {
        busy.set(true);
        match load().await {
            Ok(rows) => { notes.set(rows); status.set(String::from("已更新")); }
            Err(error) => status.set(error),
        }
        busy.set(false);
    });
    reload();

    view! {
        <main><h1>"Rust 筆記本"</h1>
        <form on:submit=move |ev| {
            ev.prevent_default();
            if busy.get_untracked() { return; }
            let value = title.get_untracked();
            busy.set(true);
            spawn_local(async move {
                match save(value).await {
                    Ok(()) => { title.set(String::new()); reload(); }
                    Err(error) => { status.set(error); busy.set(false); }
                }
            });
        }>
            <label>"標題 " <input prop:value=move || title.get() disabled=move || busy.get()
                on:input=move |ev| title.set(event_target_value(&ev)) /></label>
            <button disabled=move || busy.get()>"新增"</button>
        </form>
        <button on:click=move |_| reload() disabled=move || busy.get()>"重新讀取"</button>
        <p role="status">{move || status.get()}</p>
        <ol>{move || notes.get().into_iter().map(|note| view! {
            <li data-id=note.id>{note.title}</li>
        }).collect_view()}</ol></main>
    }
}

fn main() { leptos::mount::mount_to_body(App); }
