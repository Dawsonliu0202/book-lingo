use std::io::Read;
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager};

use crate::db;
use crate::error::{AppError, AppResult};

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::SqlitePool,
    pub books_dir: PathBuf,
    pub covers_dir: PathBuf,
    pub exports_dir: PathBuf,
    pub dict_resource_path: PathBuf,
    pub dict_resource_signature: String,
}

fn compute_file_sha256(path: &Path) -> AppResult<String> {
    let file = std::fs::File::open(path)?;
    let mut reader = std::io::BufReader::new(file);
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 8192];

    loop {
        let read = reader.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }

    Ok(format!("{:x}", hasher.finalize()))
}

impl AppState {
    pub async fn initialize(app: &AppHandle) -> AppResult<Self> {
        let app_dir = app
            .path()
            .app_data_dir()
            .map_err(|error| AppError::unknown(format!("resolve app data dir failed: {error}")))?;
        let books_dir = app_dir.join("books");
        let covers_dir = app_dir.join("covers");
        let exports_dir = app_dir.join("exports");
        let dict_resource_path = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("resources")
            .join("ecdict.csv");
        let dict_resource_signature = compute_file_sha256(&dict_resource_path)?;
        std::fs::create_dir_all(&books_dir)?;
        std::fs::create_dir_all(&covers_dir)?;
        std::fs::create_dir_all(&exports_dir)?;

        let db_path = app_dir.join("app.db");
        let db = db::connect(&db_path).await?;

        Ok(Self {
            db,
            books_dir,
            covers_dir,
            exports_dir,
            dict_resource_path,
            dict_resource_signature,
        })
    }
}
