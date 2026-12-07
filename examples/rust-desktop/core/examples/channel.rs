use std::{sync::mpsc, thread};
use queue_core::count_open;

fn main() {
    let (sender, receiver) = mpsc::channel();
    let input = String::from("open\ndone\nopen");
    let worker = thread::spawn(move || sender.send(count_open(&input)).unwrap());
    println!("Result: {:?}", receiver.recv().unwrap());
    worker.join().unwrap();
}
