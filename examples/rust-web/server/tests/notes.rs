use axum::{body::{to_bytes, Body}, http::{Request, StatusCode}};
use notebook_api::{app, database};
use serde_json::{Value, json};
use tower::ServiceExt;

#[tokio::test]
async fn create_reject_and_list() {
    let api = app(database("sqlite::memory:").await.unwrap());
    for (title, expected) in [(" 看 Rust ", StatusCode::CREATED), ("   ", StatusCode::BAD_REQUEST)] {
        let req = Request::post("/api/notes").header("content-type", "application/json")
            .body(Body::from(json!({"title": title}).to_string())).unwrap();
        let res = api.clone().oneshot(req).await.unwrap();
        assert_eq!(res.status(), expected);
    }
    let req = Request::get("/api/notes").body(Body::empty()).unwrap();
    let res = api.oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let body = to_bytes(res.into_body(), 4096).await.unwrap();
    let rows: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(rows, json!([{"id":1,"title":"看 Rust"}]));
}
