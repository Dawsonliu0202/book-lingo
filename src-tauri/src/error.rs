use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: String,
    pub message: String,
}

impl AppError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Self {
            code: code.to_string(),
            message: message.into(),
        }
    }

    pub fn validation(message: impl Into<String>) -> Self {
        ErrorKind::Validation(message.into()).into()
    }

    pub fn unknown(message: impl Into<String>) -> Self {
        ErrorKind::Unknown(message.into()).into()
    }
}

#[derive(Debug, Error)]
pub enum ErrorKind {
    #[error("file not found: {0}")]
    FileNotFound(String),
    #[error("invalid epub: {0}")]
    InvalidEpub(String),
    #[error("database error: {0}")]
    Db(String),
    #[error("dictionary is not ready")]
    DictNotReady,
    #[error("duplicate entry: {0}")]
    DuplicateEntry(String),
    #[error("validation error: {0}")]
    Validation(String),
    #[error("unknown error: {0}")]
    Unknown(String),
}

impl From<ErrorKind> for AppError {
    fn from(value: ErrorKind) -> Self {
        match value {
            ErrorKind::FileNotFound(message) => Self::new("FILE_NOT_FOUND", message),
            ErrorKind::InvalidEpub(message) => Self::new("INVALID_EPUB", message),
            ErrorKind::Db(message) => Self::new("DB_ERROR", message),
            ErrorKind::DictNotReady => Self::new("DICT_NOT_READY", "Dictionary is not ready"),
            ErrorKind::DuplicateEntry(message) => Self::new("DUPLICATE_ENTRY", message),
            ErrorKind::Validation(message) => Self::new("VALIDATION_ERROR", message),
            ErrorKind::Unknown(message) => Self::new("UNKNOWN", message),
        }
    }
}

impl From<std::io::Error> for AppError {
    fn from(value: std::io::Error) -> Self {
        ErrorKind::Unknown(value.to_string()).into()
    }
}

impl From<sqlx::Error> for AppError {
    fn from(value: sqlx::Error) -> Self {
        ErrorKind::Db(value.to_string()).into()
    }
}

impl From<csv::Error> for AppError {
    fn from(value: csv::Error) -> Self {
        ErrorKind::Unknown(value.to_string()).into()
    }
}

impl From<sqlx::migrate::MigrateError> for AppError {
    fn from(value: sqlx::migrate::MigrateError) -> Self {
        ErrorKind::Db(value.to_string()).into()
    }
}

pub type AppResult<T> = Result<T, AppError>;
