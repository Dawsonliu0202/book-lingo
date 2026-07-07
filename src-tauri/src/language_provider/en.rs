use async_trait::async_trait;
use regex::Regex;
use rust_stemmers::{Algorithm, Stemmer};

use crate::error::AppResult;
use crate::models::dict::{DbDictRow, DictEntry, Token};

use super::LanguageProvider;

pub struct EnglishProvider {
    stemmer: Stemmer,
}

impl EnglishProvider {
    pub fn new() -> Self {
        Self {
            stemmer: Stemmer::create(Algorithm::English),
        }
    }
}

#[async_trait]
impl LanguageProvider for EnglishProvider {
    fn tokenize(&self, text: &str) -> Vec<Token> {
        let regex = Regex::new(r"[A-Za-z']+").expect("valid token regex");
        regex
            .find_iter(text)
            .map(|found| Token {
                text: found.as_str().to_string(),
                start_offset: found.start(),
                end_offset: found.end(),
            })
            .collect()
    }

    fn lemmatize(&self, word: &str) -> String {
        let cleaned = word.to_ascii_lowercase();
        if cleaned.len() <= 3 {
            return cleaned;
        }

        self.stemmer.stem(&cleaned).to_string()
    }

    async fn lookup(
        &self,
        pool: &sqlx::SqlitePool,
        lemma: &str,
    ) -> AppResult<Option<DictEntry>> {
        let row = sqlx::query_as::<_, DbDictRow>(
            "SELECT word, phonetic, pos, definition_json, exchange FROM dictionary_cache WHERE word = ? AND language = 'en'",
        )
        .bind(lemma)
        .fetch_optional(pool)
        .await?;

        Ok(row.map(Into::into))
    }
}

