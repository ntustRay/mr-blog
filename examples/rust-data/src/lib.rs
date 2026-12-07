use csv::{Reader, StringRecord};
use rayon::prelude::*;
use std::{error::Error, io::{Error as IoError, ErrorKind, Read}};

pub type Failure = Box<dyn Error + Send + Sync>;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Stats {
    pub rows: u64,
    pub errors: u64,
}

fn invalid(message: String) -> Failure {
    IoError::new(ErrorKind::InvalidData, message).into()
}

fn classify(record: &StringRecord) -> Result<bool, Failure> {
    match record.get(0) {
        Some("ERROR") => Ok(true),
        Some("INFO" | "WARN") => Ok(false),
        other => Err(invalid(format!("unknown level {other:?}"))),
    }
}

impl Stats {
    fn add(&mut self, is_error: bool) {
        self.rows += 1;
        self.errors += u64::from(is_error);
    }
}

pub fn summarize(input: impl Read, mode: &str) -> Result<Stats, Failure> {
    let mut reader = Reader::from_reader(input);
    if reader.headers()? != &StringRecord::from(vec!["level", "message"]) {
        return Err(invalid("expected headers level,message".to_owned()));
    }
    let mut stats = Stats::default();
    match mode {
        "batch" | "parallel" => {
            let records = reader.records().collect::<Result<Vec<_>, _>>()?;
            if mode == "batch" {
                for record in &records { stats.add(classify(record)?); }
            } else {
                stats.errors = records.par_iter().map(|r| classify(r).map(u64::from))
                    .try_reduce(|| 0, |a, b| Ok(a + b))?;
                stats.rows = records.len() as u64;
            }
        }
        "stream" => {
            for record in reader.records() { stats.add(classify(&record?)?); }
        }
        "reuse" => {
            let mut record = StringRecord::new();
            while reader.read_record(&mut record)? { stats.add(classify(&record)?); }
        }
        other => return Err(invalid(format!("unknown mode {other}"))),
    }
    Ok(stats)
}

#[cfg(test)]
mod tests {
    use super::*;
    const MODES: [&str; 4] = ["batch", "stream", "reuse", "parallel"];

    #[test]
    fn modes_agree_on_quoted_fields_and_empty_file_with_headers() {
        for mode in MODES {
            let input = include_bytes!("../fixtures/events.csv");
            assert_eq!(summarize(input.as_slice(), mode).unwrap(), Stats { rows: 4, errors: 2 });
            assert_eq!(summarize("level,message\n".as_bytes(), mode).unwrap(), Stats::default());
        }
    }

    #[test]
    fn every_mode_rejects_bad_input() {
        for mode in MODES {
            for text in ["name,value\nINFO,ok\n","level,message\nDEBUG,test\n","level,message\nERROR,hello,world\n"] {
                assert!(summarize(text.as_bytes(), mode).is_err());
            }
        }
    }
}
