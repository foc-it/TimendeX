use std::path::Path;
use tauri_plugin_opener::OpenerExt;
use tauri::AppHandle;

#[cfg(desktop)]
use tauri::{Emitter, Manager};

const MAX_FILE_BYTES: usize = 50 * 1024 * 1024;

fn sanitize_filename(raw: &str, fallback: &str, allowed_exts: &[&str]) -> Result<String, String> {
    let base = Path::new(raw)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .trim();
    let cleaned: String = base
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' ') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let final_name = cleaned.trim_matches(|c| c == '.' || c == ' ');
    let candidate = if final_name.is_empty() {
        fallback.to_string()
    } else {
        final_name.to_string()
    };
    let ext = Path::new(&candidate)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if !allowed_exts.contains(&ext.as_str()) {
        return Err(format!("Unsupported file extension: .{}", ext));
    }
    Ok(candidate)
}

fn open_url_in_default_browser(app: &AppHandle, url: &str) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://")
        || trimmed.starts_with("http://")
        || trimmed.starts_with("mailto:"))
    {
        return Err("Security Violation: Only http://, https://, and mailto: protocols are permitted.".to_string());
    }

    if let Ok(()) = app.opener().open_url(trimmed, None::<&str>) {
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .or_else(|_| {
                std::process::Command::new("explorer.exe")
                    .arg(trimmed)
                    .spawn()
            });
    }

    Ok(())
}

#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    open_url_in_default_browser(&app, &url)
}

#[tauri::command]
fn open_pdf_file(data: Vec<u8>, filename: String) -> Result<(), String> {
    if data.len() > MAX_FILE_BYTES {
        return Err("File exceeds 50 MB size limit.".to_string());
    }
    let safe_name = sanitize_filename(&filename, "timendex-document.pdf", &["pdf"])?;
    let mut temp = std::env::temp_dir();
    temp.push(&safe_name);
    std::fs::write(&temp, &data).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", temp.to_str().unwrap_or("")])
            .spawn()
            .or_else(|_| {
                std::process::Command::new("explorer.exe")
                    .arg(temp.to_str().unwrap_or(""))
                    .spawn()
            });
    }
    Ok(())
}

#[tauri::command]
fn save_download_file(data: Vec<u8>, filename: String) -> Result<String, String> {
    if data.len() > MAX_FILE_BYTES {
        return Err("File exceeds 50 MB size limit.".to_string());
    }
    let safe_name = sanitize_filename(
        &filename,
        "timendex-export.pdf",
        &["pdf", "xlsx", "png", "csv", "txt", "json"],
    )?;
    let base_dir = std::env::var("USERPROFILE")
        .map(|p| std::path::PathBuf::from(p).join("Downloads"))
        .unwrap_or_else(|_| std::env::temp_dir());
    let target = base_dir.join(&safe_name);
    std::fs::write(&target, &data).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.unminimize();
                let _ = win.set_focus();
                let _ = win.emit("single-instance-focus", ());
            }
        }));
    }

    builder
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            open_external_url,
            open_pdf_file,
            save_download_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running timendex application");
}

#[cfg(test)]
mod tests {
    use super::sanitize_filename;

    #[test]
    fn sanitize_filename_strips_traversal_and_enforces_extensions() {
        assert_eq!(
            sanitize_filename("../../Payslip_2026.pdf", "fallback.pdf", &["pdf"]).unwrap(),
            "Payslip_2026.pdf"
        );
        assert!(sanitize_filename("../../evil.exe", "fallback.pdf", &["pdf"]).is_err());
        assert!(sanitize_filename("script.bat", "fallback.pdf", &["pdf", "xlsx"]).is_err());
        assert_eq!(
            sanitize_filename("", "fallback.pdf", &["pdf"]).unwrap(),
            "fallback.pdf"
        );
    }
}
