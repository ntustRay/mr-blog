use std::{env, fs, path::PathBuf, process::ExitCode};
use taskscan::{Status, parse_tasks, summarize};

fn main() -> ExitCode {
    let mut args = env::args_os().skip(1);
    let Some(path) = args.next() else {
        eprintln!("Usage: taskscan <file> [open|done]");
        return ExitCode::from(2);
    };
    let filter = match args.next() {
        None => None,
        Some(value) => match value.to_str().and_then(Status::from_token) {
            Some(status) => Some(status),
            None => {
                eprintln!(
                    "Unknown filter '{}'. Use open or done.",
                    value.to_string_lossy()
                );
                return ExitCode::from(2);
            }
        },
    };
    if args.next().is_some() {
        eprintln!("Usage: taskscan <file> [open|done]");
        return ExitCode::from(2);
    }

    let path = PathBuf::from(path);
    let input = match fs::read_to_string(&path) {
        Ok(input) => input,
        Err(error) => {
            eprintln!("Cannot read {}: {error}", path.display());
            return ExitCode::FAILURE;
        }
    };
    let tasks = match parse_tasks(&input) {
        Ok(tasks) => tasks,
        Err(error) => {
            eprintln!("{}: {error}", path.display());
            return ExitCode::FAILURE;
        }
    };

    for task in tasks
        .iter()
        .filter(|task| filter.is_none_or(|status| task.status == status))
    {
        println!("{} | {}", task.status, task.title);
    }

    let counts = summarize(&tasks);
    println!(
        "Total: {}, open: {}, done: {}",
        counts.total, counts.open, counts.done
    );
    ExitCode::SUCCESS
}
