//! Runs the fixtures shared with the TypeScript implementation.

use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use aether_theme::{parse_manifest, IssueCode, ThemeManifest, Wallpaper};

fn fixtures() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../fixtures/theme-manifests")
}

fn json_files(directory: &str) -> Vec<PathBuf> {
    let mut files: Vec<PathBuf> = fs::read_dir(fixtures().join(directory))
        .expect("fixture directory exists")
        .map(|entry| entry.expect("readable directory entry").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect();
    files.sort();
    files
}

fn file_name(path: &Path) -> String {
    path.file_name()
        .expect("fixture has a file name")
        .to_string_lossy()
        .into_owned()
}

fn read(path: &Path) -> String {
    fs::read_to_string(path).expect("fixture is readable UTF-8")
}

#[test]
fn accepts_every_valid_fixture() {
    let files = json_files("valid");
    assert!(!files.is_empty());
    for path in files {
        if let Err(issues) = parse_manifest(&read(&path)) {
            panic!("{} was rejected: {issues:?}", file_name(&path));
        }
    }
}

#[test]
fn rejects_every_invalid_fixture_with_the_expected_code() {
    let expected: BTreeMap<String, String> =
        serde_json::from_str(&read(&fixtures().join("invalid.expected.json")))
            .expect("invalid.expected.json is a string map");

    let files = json_files("invalid");
    let names: Vec<String> = files.iter().map(|path| file_name(path)).collect();
    assert_eq!(
        names,
        expected.keys().cloned().collect::<Vec<_>>(),
        "invalid.expected.json must list exactly the invalid fixtures"
    );

    for path in files {
        let name = file_name(&path);
        let code = &expected[&name];
        match parse_manifest(&read(&path)) {
            Ok(_) => panic!("{name} was accepted, expected {code}"),
            Err(issues) => assert!(
                issues.iter().any(|issue| issue.code.as_str() == code),
                "{name}: expected {code}, got {issues:?}"
            ),
        }
    }
}

#[test]
fn returns_the_typed_manifest() {
    let manifest =
        parse_manifest(&read(&fixtures().join("valid/full-video.json"))).expect("valid fixture");
    assert_eq!(manifest.name.ru.as_deref(), Some("Ночная трасса"));
    assert!(matches!(manifest.wallpaper, Wallpaper::Video { .. }));
    assert_eq!(manifest.assets.len(), 3);
}

#[test]
fn points_at_the_offending_value() {
    let issues = parse_manifest(&read(&fixtures().join("invalid/undeclared-asset.json")))
        .expect_err("invalid fixture");
    assert_eq!(issues.len(), 1);
    assert_eq!(issues[0].code, IssueCode::AssetUndeclared);
    assert_eq!(issues[0].path, "/wallpaper/asset");
    assert_eq!(
        issues[0].to_string(),
        "asset.undeclared at /wallpaper/asset: \"assets/missing.png\" is not listed in assets."
    );
}

#[test]
fn treats_whole_floats_as_integers_like_a_javascript_reader() {
    let json = read(&fixtures().join("valid/minimal-static.json"))
        .replace("\"formatVersion\": 1,", "\"formatVersion\": 1.0,")
        .replace("\"bytes\": 482113,", "\"bytes\": 482113.0,");
    let manifest = parse_manifest(&json).expect("1.0 and 482113.0 are integers in JSON");
    assert_eq!(manifest.format_version, 1);
    assert_eq!(manifest.assets[0].bytes, 482_113);
}

#[test]
fn round_trips_through_serialization() {
    for path in json_files("valid") {
        let manifest = parse_manifest(&read(&path)).expect("valid fixture");
        let json = serde_json::to_string(&manifest).expect("manifest serializes");
        let again: ThemeManifest = parse_manifest(&json).expect("serialized manifest is valid");
        assert_eq!(manifest, again);
    }
}

#[test]
fn survives_hostile_input() {
    let deep = "[".repeat(100_000);
    for input in ["", "\0", "{", "null", "1e999", deep.as_str()] {
        assert!(parse_manifest(input).is_err());
    }
}
