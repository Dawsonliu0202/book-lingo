#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod epub_module;
mod error;
mod language_provider;
mod models;
mod review_module;
mod state;
mod vocab_module;

use tauri::Manager;

use crate::state::AppState;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_handle = app.handle().clone();
            let state = tauri::async_runtime::block_on(AppState::initialize(&app_handle))
                .expect("failed to initialize application state");
            let bootstrap_state = state.clone();

            app.manage(state);

            tauri::async_runtime::spawn(async move {
                if let Err(error) =
                    language_provider::dict_loader::bootstrap_dictionary(&app_handle, &bootstrap_state).await
                {
                    eprintln!("dictionary bootstrap failed: {} - {}", error.code, error.message);
                }
            });

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::book_commands::import_book,
            commands::book_commands::list_books,
            commands::book_commands::get_book_detail,
            commands::book_commands::update_reading_progress,
            commands::book_commands::delete_book,
            commands::book_commands::get_book_file_bytes,
            commands::dict_commands::tokenize_text,
            commands::dict_commands::lookup_word,
            commands::dict_commands::get_dict_import_status,
            commands::vocab_commands::add_vocab,
            commands::vocab_commands::list_vocab,
            commands::vocab_commands::update_vocab,
            commands::vocab_commands::delete_vocab,
            commands::vocab_commands::export_vocab,
            commands::review_commands::get_due_reviews,
            commands::review_commands::submit_review_result,
            commands::review_commands::get_review_stats,
            commands::settings_commands::get_setting,
            commands::settings_commands::set_setting
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
