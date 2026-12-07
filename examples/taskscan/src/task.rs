use std::{error::Error, fmt};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    Open,
    Done,
}

impl Status {
    pub fn from_token(token: &str) -> Option<Self> {
        match token {
            "open" => Some(Self::Open),
            "done" => Some(Self::Done),
            _ => None,
        }
    }
}

impl fmt::Display for Status {
    fn fmt(&self, output: &mut fmt::Formatter<'_>) -> fmt::Result {
        let text = match self {
            Self::Open => "open",
            Self::Done => "done",
        };
        output.write_str(text)
    }
}

#[derive(Debug, PartialEq, Eq)]
pub struct Task<'a> {
    pub status: Status,
    pub title: &'a str,
}

#[derive(Debug, PartialEq, Eq)]
enum ParseErrorKind {
    MissingSeparator,
    UnknownStatus,
    EmptyTitle,
}

#[derive(Debug, PartialEq, Eq)]
pub struct ParseError {
    line: usize,
    kind: ParseErrorKind,
}

impl fmt::Display for ParseError {
    fn fmt(&self, output: &mut fmt::Formatter<'_>) -> fmt::Result {
        let reason = match self.kind {
            ParseErrorKind::MissingSeparator => "missing '|'; expected status|title",
            ParseErrorKind::UnknownStatus => "expected status 'open' or 'done'",
            ParseErrorKind::EmptyTitle => "title is empty",
        };
        write!(output, "line {}: {reason}", self.line)
    }
}

impl Error for ParseError {}

pub fn parse_tasks(input: &str) -> Result<Vec<Task<'_>>, ParseError> {
    let input = input.strip_prefix('\u{feff}').unwrap_or(input);
    let mut tasks = Vec::new();

    for (index, line) in input.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        tasks.push(parse_line(line, index + 1)?);
    }

    Ok(tasks)
}

fn parse_line(line: &str, line_number: usize) -> Result<Task<'_>, ParseError> {
    let error = |kind| ParseError {
        line: line_number,
        kind,
    };

    let (status, title) = line
        .split_once('|')
        .ok_or_else(|| error(ParseErrorKind::MissingSeparator))?;
    let status = Status::from_token(status.trim())
        .ok_or_else(|| error(ParseErrorKind::UnknownStatus))?;
    let title = title.trim();
    if title.is_empty() {
        return Err(error(ParseErrorKind::EmptyTitle));
    }

    Ok(Task { status, title })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_bom_crlf_blank_lines_and_pipes_in_titles() {
        let input = "\u{feff} open | 補上測試 | CLI \r\n\r\ndone|整理筆記\r\n";
        let tasks = parse_tasks(input).unwrap();
        assert_eq!(
            tasks,
            [
                Task {
                    status: Status::Open,
                    title: "補上測試 | CLI",
                },
                Task {
                    status: Status::Done,
                    title: "整理筆記",
                },
            ]
        );
    }

    #[test]
    fn reports_the_physical_line_after_a_blank_line() {
        let error = parse_tasks("open|補上測試\n\nlater|整理筆記").unwrap_err();
        assert_eq!(error.line, 3);
        assert_eq!(error.kind, ParseErrorKind::UnknownStatus);
    }

    #[test]
    fn distinguishes_a_missing_separator_from_an_empty_title() {
        let missing = parse_tasks("open 補上測試").unwrap_err();
        let empty = parse_tasks("open|  ").unwrap_err();
        assert_eq!(missing.kind, ParseErrorKind::MissingSeparator);
        assert_eq!(empty.kind, ParseErrorKind::EmptyTitle);
    }
}
