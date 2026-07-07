use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Token {
    pub text: String,
    pub start_offset: usize,
    pub end_offset: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DictEntry {
    pub word: String,
    pub phonetic: Option<String>,
    pub definition_zh: Option<String>,
    pub definition_en: Option<String>,
    pub pos: Option<String>,
    pub exchange: Option<String>,
}

#[derive(Debug, Clone, FromRow)]
pub struct DbDictRow {
    pub word: String,
    pub phonetic: Option<String>,
    pub pos: Option<String>,
    pub definition_json: Option<String>,
    pub exchange: Option<String>,
}

impl From<DbDictRow> for DictEntry {
    fn from(value: DbDictRow) -> Self {
        let json = value
            .definition_json
            .as_deref()
            .and_then(|raw| serde_json::from_str::<serde_json::Value>(raw).ok());

        Self {
            word: value.word,
            phonetic: value.phonetic,
            definition_zh: json
                .as_ref()
                .and_then(|item| item.get("translation"))
                .and_then(|value| value.as_str())
                .map(ToOwned::to_owned),
            definition_en: json
                .as_ref()
                .and_then(|item| item.get("definition"))
                .and_then(|value| value.as_str())
                .map(ToOwned::to_owned),
            pos: value.pos,
            exchange: value.exchange,
        }
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DictImportStatus {
    pub ready: bool,
    pub total_entries: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LookupWordParams {
    pub word: String,
    pub language: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenizeTextParams {
    pub text: String,
    pub language: String,
}

