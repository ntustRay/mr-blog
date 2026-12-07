use eframe::egui;
use queue_core::count_open;
use std::{sync::mpsc::{self, Receiver, TryRecvError}, thread};

struct QueueApp {
    text: String,
    result: String,
    pending: Option<Receiver<Result<usize, String>>>,
}

impl QueueApp {
    fn new() -> Self {
        Self { text: String::from("open\ndone\nopen"), result: String::from("Ready"), pending: None }
    }

    fn start(&mut self, ctx: &egui::Context) {
        let (send, receive) = mpsc::channel();
        let snapshot = self.text.clone();
        let repaint = ctx.clone();
        self.pending = Some(receive);
        self.result = String::from("Counting…");
        thread::spawn(move || {
            let _ = send.send(count_open(&snapshot));
            repaint.request_repaint();
        });
    }

    fn poll(&mut self) {
        let Some(receiver) = &self.pending else { return; };
        self.result = match receiver.try_recv() {
            Ok(Ok(n)) => format!("Open: {n}"),
            Ok(Err(message)) => message,
            Err(TryRecvError::Empty) => return,
            Err(TryRecvError::Disconnected) => String::from("Worker stopped"),
        };
        self.pending = None;
    }
}

impl eframe::App for QueueApp {
    fn update(&mut self, ctx: &egui::Context, _: &mut eframe::Frame) {
        self.poll();
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.heading("Queue Inspector");
            ui.label("One status per line: open or done");
            ui.add_enabled(self.pending.is_none(), egui::TextEdit::multiline(&mut self.text));
            if ui.add_enabled(self.pending.is_none(), egui::Button::new("Count")).clicked() {
                self.start(ctx);
            }
            ui.label(&self.result);
        });
    }
}

fn main() -> eframe::Result<()> {
    eframe::run_native("Queue Inspector", Default::default(), Box::new(|_| Ok(Box::new(QueueApp::new()))))
}
