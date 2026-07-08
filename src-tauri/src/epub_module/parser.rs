use std::collections::HashMap;
use std::fs::File;
use std::io::BufReader;
use std::path::{Component, Path, PathBuf};

use epub::doc::{EpubDoc, NavPoint};

use crate::error::{AppResult, ErrorKind};

#[derive(Debug, Clone)]
pub struct ParsedChapter {
    pub title: String,
    pub href: String,
}

#[derive(Debug, Clone)]
pub struct ParsedBook {
    pub title: String,
    pub author: Option<String>,
    pub language: String,
    pub cover: Option<ParsedCover>,
    pub chapters: Vec<ParsedChapter>,
}

#[derive(Debug, Clone)]
pub struct ParsedCover {
    pub data: Vec<u8>,
    pub extension: String,
}

fn normalize_archive_path(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

fn relativize_archive_path(path: &Path, root_base: &Path) -> String {
    let relative = if root_base.as_os_str().is_empty() {
        path
    } else {
        path.strip_prefix(root_base).unwrap_or(path)
    };

    normalize_archive_path(relative)
}

fn strip_fragment(value: &str) -> &str {
    value.split('#').next().unwrap_or(value)
}

fn sanitize_text(value: &str) -> Option<String> {
    let cleaned = value.split_whitespace().collect::<Vec<_>>().join(" ");
    if cleaned.is_empty() {
        None
    } else {
        Some(cleaned)
    }
}

fn humanize_chapter_title(href: &str) -> String {
    let stem = Path::new(href)
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("Untitled");

    let humanized = stem.replace(['_', '-'], " ");
    sanitize_text(&humanized).unwrap_or_else(|| "Untitled".to_string())
}

fn resolve_internal_href(base_file: &Path, href: &str, root_base: &Path) -> String {
    let target = strip_fragment(href);
    let joined = base_file
        .parent()
        .unwrap_or_else(|| Path::new(""))
        .join(target);
    let mut normalized = PathBuf::new();

    for component in joined.components() {
        match component {
            Component::CurDir => {}
            Component::ParentDir => {
                normalized.pop();
            }
            Component::Normal(segment) => normalized.push(segment),
            Component::Prefix(prefix) => normalized.push(prefix.as_os_str()),
            Component::RootDir => {}
        }
    }

    relativize_archive_path(&normalized, root_base)
}

fn collect_ncx_navpoints(
    points: &[NavPoint],
    root_base: &Path,
    labels: &mut HashMap<String, String>,
) {
    for point in points {
        labels
            .entry(relativize_archive_path(&point.content, root_base))
            .or_insert_with(|| point.label.clone());
        collect_ncx_navpoints(&point.children, root_base, labels);
    }
}

fn collect_epub3_nav_labels(
    content: &str,
    nav_path: &Path,
    root_base: &Path,
    labels: &mut HashMap<String, String>,
) {
    let Ok(document) = roxmltree::Document::parse(content) else {
        return;
    };

    let mut target_navs = Vec::new();

    for node in document.descendants().filter(|node| node.has_tag_name("nav")) {
        let is_toc = node.attributes().any(|attribute| {
            let name = attribute.name();
            let value = attribute.value();
            value.split_whitespace().any(|token| token == "toc")
                || (name == "role" && value.contains("doc-toc"))
        });

        if is_toc {
            target_navs.push(node);
        }
    }

    let nav_iter = if target_navs.is_empty() {
        document
            .descendants()
            .filter(|node| node.has_tag_name("nav"))
            .collect::<Vec<_>>()
    } else {
        target_navs
    };

    for nav in nav_iter {
        for anchor in nav.descendants().filter(|node| node.has_tag_name("a")) {
            let Some(href) = anchor.attribute("href") else {
                continue;
            };
            let Some(label) = anchor.text().and_then(sanitize_text) else {
                continue;
            };
            let resolved = resolve_internal_href(nav_path, href, root_base);
            labels.entry(resolved).or_insert(label);
        }
    }
}

fn chapter_labels(doc: &mut EpubDoc<BufReader<File>>) -> HashMap<String, String> {
    let mut labels = HashMap::new();
    let root_base = doc.root_base.clone();

    if !doc.toc.is_empty() {
        collect_ncx_navpoints(&doc.toc, &root_base, &mut labels);
    }

    if labels.is_empty() {
        if let Some(nav_id) = doc.get_nav_id() {
            let nav_path = doc.resources.get(&nav_id).map(|item| item.path.clone());
            if let (Some(nav_path), Some((content, _mime))) = (nav_path, doc.get_resource_str(&nav_id)) {
                collect_epub3_nav_labels(&content, &nav_path, &root_base, &mut labels);
            }
        }
    }

    labels
}

fn cover_extension_from_mime(mime: &str) -> Option<String> {
    match mime {
        "image/jpeg" => Some("jpg".to_string()),
        "image/png" => Some("png".to_string()),
        "image/webp" => Some("webp".to_string()),
        "image/gif" => Some("gif".to_string()),
        "image/svg+xml" => Some("svg".to_string()),
        _ => None,
    }
}

fn extract_cover(doc: &mut EpubDoc<BufReader<File>>) -> Option<ParsedCover> {
    let cover_id = doc.get_cover_id();
    let cover_extension = cover_id
        .as_ref()
        .and_then(|id| doc.resources.get(id))
        .and_then(|resource| resource.path.extension().and_then(|ext| ext.to_str()))
        .map(|ext| ext.to_ascii_lowercase());

    let (data, mime) = doc.get_cover()?;
    let extension = cover_extension
        .or_else(|| cover_extension_from_mime(&mime))
        .unwrap_or_else(|| "bin".to_string());

    Some(ParsedCover { data, extension })
}

pub fn parse_epub_metadata(path: &Path) -> AppResult<ParsedBook> {
    if !path.exists() {
        return Err(ErrorKind::FileNotFound(path.display().to_string()).into());
    }

    let extension = path
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if extension != "epub" {
        return Err(ErrorKind::InvalidEpub(format!(
            "expected .epub file, got {}",
            path.display()
        ))
        .into());
    }

    let mut doc =
        EpubDoc::new(path).map_err(|error| ErrorKind::InvalidEpub(error.to_string()))?;
    let labels = chapter_labels(&mut doc);
    let fallback_title = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("Untitled");

    let title = doc
        .get_title()
        .as_deref()
        .and_then(sanitize_text)
        .or_else(|| sanitize_text(fallback_title))
        .unwrap_or_else(|| "Untitled".to_string());

    let author = doc
        .mdata("creator")
        .and_then(|item| sanitize_text(&item.value));
    let language = doc
        .mdata("language")
        .and_then(|item| sanitize_text(&item.value))
        .unwrap_or_else(|| "en".to_string());
    let cover = extract_cover(&mut doc);

    let mut chapters = Vec::new();
    for spine_item in &doc.spine {
        let Some(resource) = doc.resources.get(&spine_item.idref) else {
            continue;
        };
        let href = relativize_archive_path(&resource.path, &doc.root_base);
        let title = labels
            .get(&href)
            .cloned()
            .unwrap_or_else(|| humanize_chapter_title(&href));
        chapters.push(ParsedChapter { title, href });
    }

    if chapters.is_empty() {
        return Err(ErrorKind::InvalidEpub("epub spine is empty".to_string()).into());
    }

    Ok(ParsedBook {
        title,
        author,
        language,
        cover,
        chapters,
    })
}
