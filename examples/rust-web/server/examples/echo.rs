use axum::{http::StatusCode, routing::post, Json, Router};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Serialize)]
struct Draft {
    title: String,
}

async fn echo(Json(draft): Json<Draft>) -> Result<Json<Draft>, StatusCode> {
    if draft.title.trim().is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(Json(draft))
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let app = Router::new().route("/echo", post(echo));
    let socket = tokio::net::TcpListener::bind("127.0.0.1:3000").await?;
    axum::serve(socket, app).await
}
