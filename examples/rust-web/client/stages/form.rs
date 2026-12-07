use leptos::prelude::*;

#[component]
fn App() -> impl IntoView {
    let title = RwSignal::new(String::new());
    view! {
        <main><h1>"Rust 筆記本"</h1>
            <label>"標題 " <input on:input=move |ev| title.set(event_target_value(&ev)) /></label>
            <p>"草稿：" {move || title.get()}</p>
        </main>
    }
}

fn main() { leptos::mount::mount_to_body(App); }
