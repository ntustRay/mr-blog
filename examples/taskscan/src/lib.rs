mod task;

pub use task::{ParseError, Status, Task, parse_tasks};

#[derive(Debug, PartialEq, Eq)]
pub struct Counts {
    pub total: usize,
    pub open: usize,
    pub done: usize,
}

pub fn summarize(tasks: &[Task<'_>]) -> Counts {
    let total = tasks.len();
    let open = tasks
        .iter()
        .filter(|task| task.status == Status::Open)
        .count();

    Counts {
        total,
        open,
        done: total - open,
    }
}
