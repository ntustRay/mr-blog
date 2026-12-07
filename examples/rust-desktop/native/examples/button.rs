use eframe::egui;

#[derive(Default)]
struct Counter { clicks: usize }

impl eframe::App for Counter {
    fn update(&mut self, ctx: &egui::Context, _: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ctx, |ui| {
            if ui.button("Count").clicked() { self.clicks += 1; }
            ui.label(format!("Clicks: {}", self.clicks));
        });
    }
}

fn main() -> eframe::Result<()> {
    eframe::run_native("Counter", Default::default(), Box::new(|_| Ok(Box::new(Counter::default()))))
}
