use log_count::{summarize, Failure};
use std::{env, fs::File, process::ExitCode};

fn run() -> Result<(), Failure> {
    let args: Vec<String> = env::args().skip(1).collect();
    let [mode, path] = args.as_slice() else {
        return Err("usage: log-count <batch|stream|reuse|parallel> <file.csv>".into());
    };
    let result = summarize(File::open(path)?, mode)?;
    println!("rows={} errors={}", result.rows, result.errors);
    Ok(())
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => { eprintln!("{e}"); ExitCode::FAILURE }
    }
}
