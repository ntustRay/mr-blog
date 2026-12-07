use axum::{extract::State, http::StatusCode, routing::get, Json, Router};
use serde::{Deserialize, Serialize};
use sqlx::{sqlite::SqlitePoolOptions, SqlitePool};

#[derive(Deserialize)]
pub struct Draft {
    title: String,
}

#[derive(Serialize)]
pub struct Note {
    id: i64,
    title: String,
}

pub async fn database(url: &str) -> Result<SqlitePool, sqlx::Error> {
    let pool = SqlitePoolOptions::new().max_connections(1).connect(url).await?;
    sqlx::query("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, title TEXT NOT NULL)")
        .execute(&pool).await?;
    Ok(pool)
}

async fn list(State(pool): State<SqlitePool>) -> Result<Json<Vec<Note>>, StatusCode> {
    let rows = sqlx::query_as::<_, (i64, String)>("SELECT id, title FROM notes ORDER BY id")
        .fetch_all(&pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    let notes = rows.into_iter().map(|(id, title)| Note { id, title }).collect();
    Ok(Json(notes))
}

async fn add(State(pool): State<SqlitePool>, Json(draft): Json<Draft>)
    -> Result<(StatusCode, Json<Note>), StatusCode> {
    let title = draft.title.trim().to_owned();
    if title.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }
    let result = sqlx::query("INSERT INTO notes (title) VALUES (?)")
        .bind(&title).execute(&pool).await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok((StatusCode::CREATED, Json(Note { id: result.last_insert_rowid(), title })))
}

pub fn app(pool: SqlitePool) -> Router {
    Router::new().route("/api/notes", get(list).post(add)).with_state(pool)
}
