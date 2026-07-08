use async_trait::async_trait;

use crate::error::{AppResult, ErrorKind};
use crate::models::dict::{DictEntry, Token};

pub mod dict_loader;
pub mod en;

fn canonical_language(language: &str) -> String {
    let normalized = language.trim().replace('_', "-").to_ascii_lowercase();
    let primary = normalized.split('-').next().unwrap_or_default();

    match primary {
        "en" | "eng" => "en".to_string(),
        _ => normalized,
    }
}

#[async_trait]
pub trait LanguageProvider: Send + Sync {
    fn tokenize(&self, text: &str) -> Vec<Token>;
    fn lemmatize(&self, word: &str) -> String;
    async fn lookup(&self, pool: &sqlx::SqlitePool, lemma: &str) -> AppResult<Option<DictEntry>>;
}

pub fn provider_for(language: &str) -> AppResult<Box<dyn LanguageProvider>> {
    match canonical_language(language).as_str() {
        "en" => Ok(Box::new(en::EnglishProvider::new())),
        _ => Err(ErrorKind::Validation(format!(
            "unsupported language: {language}"
        ))
        .into()),
    }
}
