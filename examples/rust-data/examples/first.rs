fn main() {
    let mut errors = 0;
    for level in ["INFO", "ERROR", "WARN", "ERROR"] {
        if level == "ERROR" { errors += 1; }
    }
    println!("errors={errors}");
}
