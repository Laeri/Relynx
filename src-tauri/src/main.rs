// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod client;
mod commands;
mod config;
mod cookie_jar;
mod environment;
mod error;
mod import;
mod license;
mod model;
mod pathdiff;
mod runner;
mod sanitize;
mod tree;

use commands::{
    add_existing_collections, add_group_node, add_request_node, choose_file_relative_to,
    copy_logfile_content_to_clipboard, copy_to_clipboard, delete_node, drag_and_drop,
    get_app_environment, get_cookie_jar_command, get_log_path_command, get_response_filepath,
    hide_group, import_jetbrains_folder_command, import_postman_collection, is_directory_empty,
    is_signature_valid, load_environments, load_license_data_command, load_requests_for_collection,
    load_workspace, open_folder_native, remove_collection, rename_group,
    reorder_nodes_within_parent, run_request, save_cookie_jar_command, save_environments,
    save_license_data_command, save_request, select_directory, select_file, update_workspace,
    validate_group_name, validate_response_filepath, RELYNX_CONTEXT,
};
use config::get_data_dir;
use log::LevelFilter;
use specta_typescript::Typescript;
use tauri::Manager;
use tauri_plugin_log::{Target, TargetKind};
use tauri_specta::{collect_commands, Builder as SpectaBuilder};

static mut LICENSE_PUB_KEY: String = String::new();
static mut LICENSE_PRIV_KEY: String = String::new();

#[allow(clippy::result_unit_err)]
pub fn get_license_pub_key() -> Result<String, ()> {
    let key = unsafe { LICENSE_PUB_KEY.clone() };
    if key.is_empty() {
        return Err(());
    }
    Ok(key)
}

pub fn get_license_priv_key() -> String {
    unsafe { LICENSE_PRIV_KEY.clone() }
}

fn build_specta() -> SpectaBuilder<tauri::Wry> {
    SpectaBuilder::<tauri::Wry>::new().commands(collect_commands![
        load_workspace,
        remove_collection,
        select_directory,
        select_file,
        is_directory_empty,
        update_workspace,
        add_existing_collections,
        load_requests_for_collection,
        import_postman_collection,
        import_jetbrains_folder_command,
        run_request,
        save_request,
        copy_to_clipboard,
        open_folder_native,
        add_request_node,
        add_group_node,
        delete_node,
        drag_and_drop,
        reorder_nodes_within_parent,
        load_environments,
        save_environments,
        get_response_filepath,
        validate_response_filepath,
        validate_group_name,
        rename_group,
        hide_group,
        choose_file_relative_to,
        load_license_data_command,
        save_license_data_command,
        is_signature_valid,
        get_app_environment,
        get_log_path_command,
        copy_logfile_content_to_clipboard,
        get_cookie_jar_command,
        save_cookie_jar_command,
    ])
}

fn main() {
    let context = tauri::generate_context!();

    let specta_builder = build_specta();

    #[cfg(debug_assertions)]
    specta_builder
        .export(Typescript::default(), "../src/bindings.ts")
        .expect("Failed to export typescript bindings");

    let log_level_filter = if cfg!(debug_assertions) {
        LevelFilter::Trace
    } else {
        LevelFilter::Info
    };
    let log_dir = get_data_dir().map(|dir| dir.join("logs"));
    let log_targets: Vec<Target> = match log_dir {
        Some(dir) => vec![
            Target::new(TargetKind::Stdout),
            Target::new(TargetKind::Folder {
                path: dir,
                file_name: None,
            }),
        ],
        None => vec![Target::new(TargetKind::Stdout)],
    };

    let app = tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .targets(log_targets)
                .level(log_level_filter)
                .build(),
        )
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(specta_builder.invoke_handler())
        .build(context)
        .expect("error while running tauri application");

    let mut data = RELYNX_CONTEXT.lock().unwrap();
    data.app_handle = Some(app.handle().clone());
    std::mem::drop(data);

    let pub_key_path = if cfg!(debug_assertions) {
        "resources/dev.pub_key.pem"
    } else {
        "resources/prod.pub_key.pem"
    };
    let settings_resource_path = app
        .path()
        .resolve(pub_key_path, tauri::path::BaseDirectory::Resource)
        .expect("failed to resolve resource for public key");
    let content = std::fs::read_to_string(settings_resource_path).unwrap_or_default();
    unsafe {
        LICENSE_PUB_KEY = content;
    }

    app.run(|_, _| {});
}

#[cfg(test)]
mod export_tests {
    use super::*;

    /// Re-runs the tauri-specta typescript export to keep `src/bindings.ts`
    /// in sync without launching the GUI. Run with:
    ///     cargo test --bin relynx export_bindings
    #[test]
    fn export_bindings() {
        build_specta()
            .export(Typescript::default(), "../src/bindings.ts")
            .expect("export bindings");
    }
}
