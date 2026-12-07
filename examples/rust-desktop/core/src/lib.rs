pub fn count_open(text: &str) -> Result<usize, String> {
    let mut count = 0;
    for (index, line) in text.lines().enumerate() {
        match line.trim() {
            "" | "done" => {}
            "open" => count += 1,
            other => return Err(format!("Line {}: unknown status '{}'", index + 1, other)),
        }
    }
    Ok(count)
}

#[cfg(test)]
mod tests {
    use super::count_open;

    #[test]
    fn blank_lines_and_windows_endings() {
        assert_eq!(count_open("open\r\n\r\ndone\r\nopen"), Ok(2));
    }

    #[test]
    fn report_original_line() {
        assert_eq!(count_open("open\n\nwait"), Err("Line 3: unknown status 'wait'".into()));
    }
}
