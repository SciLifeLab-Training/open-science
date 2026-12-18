"""Tests for course.reuse.subjects: terms from EDAM or another vocabulary."""

import pytest

import scripts.generate_landing  # noqa: F401  (sets up the import path)
from scripts.generate_landing import ValidationError, _check_subjects
from scripts.renderers.fair import _schema_subject, subjects


EDAM = {"name": "Data visualisation", "url": "http://edamontology.org/topic_0092"}
OTHER = {"name": "Mathematics", "url": "https://www.wikidata.org/wiki/Q395"}


def test_subjects_keeps_complete_entries_only() -> None:
    course = {"reuse": {"subjects": [EDAM, {"name": "No url"}, "plain text", OTHER]}}
    assert subjects(course) == [EDAM, OTHER]


def test_subjects_empty_when_missing() -> None:
    assert subjects({}) == []
    assert subjects({"reuse": {"subjects": []}}) == []
    assert subjects({"subjects": [EDAM]}) == []  # only under reuse


def test_edam_subject_becomes_edam_defined_term() -> None:
    term = _schema_subject(EDAM)
    assert term["@type"] == "DefinedTerm"
    assert term["@id"] == EDAM["url"]
    assert term["termCode"] == "topic_0092"
    assert term["inDefinedTermSet"] == "http://edamontology.org"


def test_https_edam_address_is_recognised() -> None:
    term = _schema_subject(
        {"name": "Data visualisation", "url": "https://edamontology.org/topic_0092"}
    )
    assert term["termCode"] == "topic_0092"


def test_other_vocabulary_has_no_edam_fields() -> None:
    term = _schema_subject(OTHER)
    assert term["name"] == "Mathematics"
    assert "termCode" not in term
    assert "inDefinedTermSet" not in term


@pytest.mark.parametrize("value", [None, "", []])
def test_check_subjects_accepts_empty(value) -> None:
    _check_subjects(value, "course.reuse.subjects")


def test_check_subjects_accepts_valid_terms() -> None:
    _check_subjects([EDAM, OTHER], "course.reuse.subjects")


@pytest.mark.parametrize(
    ("value", "message"),
    [
        ("Data visualisation", "must be a list"),
        (["Data visualisation"], "give it a name and a url"),
        ([{"url": EDAM["url"]}], "the name is missing"),
        ([{"name": "Data visualisation"}], "the url is missing"),
        ([{"name": "Data visualisation", "url": "topic_0092"}], "write the full web address"),
        ([{"name": "Data visualisation", "url": "edamontology.org/topic_0092"}], "starting with http"),
    ],
)
def test_check_subjects_explains_mistakes(value, message) -> None:
    with pytest.raises(ValidationError, match=message):
        _check_subjects(value, "course.reuse.subjects")
