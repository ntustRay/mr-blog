use std::{path::Path, process::Command};
use taskscan::{Counts, parse_tasks, summarize};

fn taskscan() -> Command {
    let mut command = Command::new(env!("CARGO_BIN_EXE_taskscan"));
    command.current_dir(Path::new(env!("CARGO_MANIFEST_DIR")));
    command
}

#[test]
fn empty_input_has_zero_counts() {
    let tasks = parse_tasks("\n \n").unwrap();
    assert_eq!(
        summarize(&tasks),
        Counts {
            total: 0,
            open: 0,
            done: 0,
        }
    );
}

#[test]
fn filters_rows_and_keeps_whole_file_counts() {
    let output = taskscan()
        .args(["fixtures/tasks.txt", "open"])
        .output()
        .unwrap();
    assert!(output.status.success());
    assert!(output.stderr.is_empty());
    assert_eq!(
        String::from_utf8(output.stdout)
            .unwrap()
            .lines()
            .collect::<Vec<_>>(),
        ["open | 補上測試", "open | 驗證 CLI", "Total: 3, open: 2, done: 1"]
    );
}

#[test]
fn invalid_data_fails_before_printing_any_rows() {
    let output = taskscan().arg("fixtures/invalid.txt").output().unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    assert!(String::from_utf8(output.stderr).unwrap().contains("line 2"));
}

#[test]
fn missing_file_is_an_input_error() {
    let output = taskscan().arg("fixtures/missing.txt").output().unwrap();
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    assert!(String::from_utf8(output.stderr).unwrap().contains("Cannot read"));
}

#[test]
fn invalid_filter_is_a_usage_error() {
    let output = taskscan()
        .args(["fixtures/tasks.txt", "later"])
        .output()
        .unwrap();
    assert_eq!(output.status.code(), Some(2));
    assert!(String::from_utf8(output.stderr).unwrap().contains("Unknown filter"));
}
