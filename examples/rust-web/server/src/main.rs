use notebook_api::{app, database};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let pool = database("sqlite://notes.db?mode=rwc").await?;
    let socket = tokio::net::TcpListener::bind("127.0.0.1:3000").await?;
    println!("API: http://127.0.0.1:3000/api/notes");
    axum::serve(socket, app(pool)).await?;
    Ok(())
}
