use log::Level;
use serde::Serialize;
use serde_json::{json, Value};

fn normalize_fields<T: Serialize>(fields: T) -> Value {
    serde_json::to_value(fields).unwrap_or_else(|error| {
        json!({
            "serializationError": error.to_string()
        })
    })
}

fn emit<T: Serialize>(level: Level, scope: &'static str, event: &str, fields: T) {
    let payload = json!({
        "scope": scope,
        "event": event,
        "fields": normalize_fields(fields),
    });

    log::log!(target: scope, level, "{}", payload);
}

#[allow(dead_code)]
pub fn trace<T: Serialize>(scope: &'static str, event: &str, fields: T) {
    emit(Level::Trace, scope, event, fields);
}

pub fn debug<T: Serialize>(scope: &'static str, event: &str, fields: T) {
    emit(Level::Debug, scope, event, fields);
}

pub fn info<T: Serialize>(scope: &'static str, event: &str, fields: T) {
    emit(Level::Info, scope, event, fields);
}

pub fn warn<T: Serialize>(scope: &'static str, event: &str, fields: T) {
    emit(Level::Warn, scope, event, fields);
}

pub fn error<T: Serialize>(scope: &'static str, event: &str, fields: T) {
    emit(Level::Error, scope, event, fields);
}
