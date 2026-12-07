use std::{env, fs::File, io::{self, BufRead, BufReader}};
use log_count::Failure;

fn main() -> Result<(), Failure> {
    let path = env::args().nth(1).ok_or("usage: import_log <file.log>")?;
    let source = BufReader::new(File::open(path)?);
    let mut output = csv::Writer::from_writer(io::stdout());
    output.write_record(["level", "message"])?;
    for (i, line) in source.lines().enumerate() {
        let line = line?;
        let (level, message) = line.split_once('\t')
            .ok_or_else(|| format!("line {} needs a tab", i + 1))?;
        output.write_record([level, message])?;
    }
    output.flush()?;
    Ok(())
}
