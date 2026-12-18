# Training Instance Developer Specification

This document describes the technical architecture, data model, validation, generated files, FAIR metadata and deployment of a **training instance branch** (`release-YYMM`).

It is intended for developers and maintainers of the SciLifeLab Training Webpage Template. Instructions for training organisers are provided in the [User Guide](https://scilifelab-training.github.io/scilifelab-training-template-user-guide/). The landing page is documented separately in `docs/developer/landing-runbook.md` on the `main` branch.

This document describes implemented behaviour, not planned functionality. For exact behaviour, the code in `scripts/` and the authored `.qmd` files is authoritative. Keep this document in sync when that code changes (see [section 17](#17-keeping-this-specification-current)).

## 1. Architecture overview

The published website consists of two layers:

- the **landing page**, built from `main` and published at the root of the website;
- individual **training instances**, each built from a `release-YYMM` branch and published in its own subdirectory.

| Branch | Purpose | Published location |
|---|---|---|
| `main` | Landing page source; home of the weekly checks | `/` |
| `release-0000` | Template for new training instances | `/0000/` |
| `release-YYMM` | Source for one training instance | `/YYMM/` |
| `gh-pages` | Machine-managed published output | Entire published website |

A training instance is one time a training is given. Each instance is self-contained: it has its own data files, content pages and generated metadata, and is deployed independently of the landing page and of other instances.

> [!IMPORTANT]
> Do not edit `gh-pages` directly during normal development. It contains machine-managed published output. Manual changes should only be made as part of a targeted recovery procedure (see [section 16](#16-deployment-recovery)).

### 1.1 Design principles

1. **One source of truth.** Structured information lives in `data/*.yml`. Renderers derive pages, navigation and metadata files from it, so a value is edited in one place only.
2. **Separate data from presentation.** YAML describes information, Python processes it, Quarto composes pages, and CSS and JavaScript provide presentation and interaction.
3. **Keep learning content flexible.** Authors choose their own content structure in `content/`, written in plain Markdown.
4. **Make optionality explicit.** Optional information is left out of pages and metadata when it is empty, rather than shown as empty sections.
5. **FAIR by default.** Citation, archiving and discovery metadata are generated from the same data as the website, so they cannot drift apart.

### 1.2 What training organisers edit

Training organisers only edit:

| What | Where |
|---|---|
| Training information | `data/*.yml` |
| Training materials | `content/` |
| Notes for instructors (not part of the website) | `instructors/` |
| Images, such as team photos and logos | `img/` |
| A few hand-written README sections | `README.md`, based on `docs/_template-README.md` |

Everything else (renderers, styles, scripts and workflows) is template code, maintained by template developers.

`instructors/` is never rendered and never published on the website, but it is public on GitHub and archived on Zenodo with the release, so it must not contain anything secret.

## 2. Repository structure

```text
release-YYMM/
├── .github/workflows/main.yml   # Instance deployment
├── _generated/                  # Generated fragments (build output)
├── _sections/                   # Reusable page sections (navbar, footer, ...)
├── _site/                       # Rendered website (build output)
├── content/
│   ├── _metadata.yml            # Settings for all content pages
│   ├── index.qmd                # Content introduction page
│   └── module-1/ ...            # One folder per content section
├── instructors/                 # Instructor notes (never rendered)
│   ├── README.md
│   └── module-1.md ...
├── data/
│   ├── announcements.yml
│   ├── course.yml
│   ├── faq.yml
│   ├── practicalities.yml
│   ├── preparation.yml
│   ├── resources.yml
│   ├── schedule.yml
│   ├── team.yml
│   └── website.yml
├── docs/
│   ├── _developer-SPEC.md       # This document
│   ├── _template-README.md      # README template for training instances
│   └── example-*                # Example image, PDF and video used by content pages
├── img/
├── js/schedule.js               # Schedule and "Next up" behaviour
├── scripts/
│   ├── content.py               # Content section and page loading
│   ├── loaders.py               # YAML loading, with readable syntax errors
│   ├── preview.py               # Preview that also rebuilds when data/ changes
│   ├── render_course.py         # Pre-render entry point and error reporting
│   ├── utils.py                 # Date formatting (also on Windows)
│   ├── validators.py            # Data validation
│   ├── writer.py                # Writes generated fragments
│   └── renderers/               # One renderer per page or component
├── *.qmd                        # Page shells (index, schedule, syllabus, ...)
├── _quarto.yml
├── styles.css
├── requirements.txt
├── .gitignore
├── CITATION.cff                 # Generated
├── .zenodo.json                 # Generated
├── CONTRIBUTING.md
├── LICENSE.md
└── README.md                    # Partly generated (see section 13.4)
```

Only the pages in the `render` list of `_quarto.yml` are built: `index.qmd`, the page shells and `content/`. Files and folders starting with `_` or `.` are never rendered by Quarto, so the documentation files in `docs/` also start with an underscore as an extra safeguard.

`_quarto.yml` lists `img`, `js` and `docs` as `resources`, so they are always copied to the website, with `"!docs/_*"` leaving out the documentation files. Listing `docs` is needed because Quarto 1.3 only copies files that are linked from Markdown: a file used only in raw HTML, such as the example video in a `<video>` element, would otherwise be missing from the published site.

## 3. Render flow

The website is rendered as part of the Quarto build:

1. `quarto render` starts and runs `scripts/render_course.py` as a pre-render step.
2. `render_course.py` deletes and recreates `_generated/`.
3. The data files are loaded (`loaders.py`) and the content sections are read (`content.py`).
4. Team members without a `name` get one built from `given_names` and `family_names` (`complete_names`).
5. Course, website, schedule and team data are validated (`validators.py`). Invalid data stops the render with an explanatory error (see [section 12](#12-validation)).
6. `available_pages` is calculated (see [section 5](#5-page-availability-and-navigation)).
7. The renderers write fragments to `_generated/`.
8. `renderers/fair.py` writes `CITATION.cff` and `.zenodo.json` to the repository root, and fills in the generated blocks of `README.md`.
9. Quarto renders the page shells, which include the generated fragments, into `_site/`.

```text
data/*.yml + content/
        │
        ▼
loaders.py + content.py ──> complete_names ──> validators.py
                                                    │
                                                    ▼
                                             render_course.py
                                                    │
                        ┌───────────────────────────┴──────────────────────┐
                        ▼                                                  ▼
               scripts/renderers/                                  renderers/fair.py
                        │                                                  │
                        ▼                                                  ▼
                 _generated/*                        CITATION.cff, .zenodo.json, README.md
                        │                              (repository root)
                        ▼
          *.qmd page shells + _sections/
                        │
                        ▼
                     Quarto ──> _site/
```

### 3.1 Generated fragments

| Fragment | Renderer | Used by |
|---|---|---|
| `template-banner.qmd` | `template_banner.py` | Overview, only when `website.template: true` |
| `previous-instance-banner.qmd` | `previous_instance_banner.py` | Navbar on all normal pages (see [section 6.7](#67-older-instance-banner)) |
| `navbar_meta.qmd`, `navbar_brand.qmd`, `navbar_links.qmd` | `navbar.py` | Navbar on all normal pages |
| `page-title.html` | `page_title.py` | Navbar on all normal pages: browser tab titles (see [section 6.8](#68-browser-tab-titles)) |
| `welcome.qmd` | `welcome.py` | Overview |
| `registration.qmd` | `registration.py` | Overview |
| `upcoming.qmd` | `upcoming.py` | Overview |
| `quick_links.qmd` | `quick_links.py` | Overview |
| `announcements.qmd`, `announcements_page.qmd` | `announcements.py` | Overview, Announcements |
| `team.qmd`, `team_page.qmd` | `team.py`, `team_page.py` | Overview, Team |
| `schedule.qmd` | `schedule.py` | Schedule |
| `syllabus.qmd` | `syllabus.py` | Syllabus |
| `practicalities.qmd`, `preparation.qmd`, `faq.qmd`, `resources.qmd` | one renderer each | Information pages |
| `footer.qmd` | `footer.py` | All normal pages |
| `content-navbar.html`, `content-next-navigation.html`, `content-footer.html` | `renderers/content.py` | Content pages. `content-navbar.html` also contains the older-instance banner and the tab title script |
| `bioschemas.html` | `fair.py` | Overview (`<head>`) |

Do not edit files in `_generated/`. They are overwritten on every render.

## 4. Data files

| Data file | Purpose | Required? |
|---|---|---|
| `course.yml` | Training identity, delivery, educational information, administration, reuse and DOIs | Yes |
| `team.yml` | People, roles and contact information | Yes |
| `website.yml` | Navbar logos, welcome, registration, quick links, footer and content sections | Yes |
| `schedule.yml` | Scheduled events | Optional; may be empty or deleted |
| `announcements.yml` | Announcements | Optional; may be empty or deleted |
| `preparation.yml`, `practicalities.yml`, `faq.yml`, `resources.yml` | Information pages | Optional; may be empty or deleted |

`course.yml`, `team.yml` and `website.yml` are required. The optional files may be empty, contain only comments, or be deleted; their page is then left out (see [section 5](#5-page-availability-and-navigation)).

### 4.1 `course.yml`

| Field | Required | Used for |
|---|---|---|
| `title`, `description` | Yes | Website, Syllabus, README, citation, Zenodo, Bioschemas |
| `mode` | Yes | Syllabus, Bioschemas `courseMode` |
| `location` | Yes | Website, Syllabus, Bioschemas `location` (required by Bioschemas). Use `"Online"` for online or self-paced training |
| `language` | Yes | Syllabus, Zenodo (ISO 639-3), Bioschemas (BCP 47). Accepts a language name or code |
| `target_audience` | Yes | Syllabus, README, Bioschemas |
| `learning_outcomes` | Yes, non-empty list | Syllabus, README, Bioschemas `teaches` |
| `keywords` | Yes, list | Syllabus, README, citation, Zenodo, Bioschemas (required by Bioschemas) |
| `organizers` | Yes, non-empty list | Syllabus, footer, Bioschemas `provider` and `organizer` |
| `contact.email` | Yes | Contact boxes on the Preparation and Practicalities pages |
| `subtitle`, `duration`, `instruction`, `credits`, `expertise_level`, `prerequisites`, `examination`, `content_providers` | No | Syllabus; some also README and Bioschemas |
| `start_date`, `end_date` | No | Website, Syllabus, README, Zenodo description, Bioschemas. Omit for self-paced training |
| `funding` | No | Syllabus, README, Zenodo, Bioschemas (see [section 13.5](#135-funding)) |
| `reuse.licence` | Yes | Licence for the Syllabus, footer, README, citation, Zenodo and Bioschemas. Must be recognised, or have an SPDX code in `reuse.licence_id` |
| `reuse.subjects` | No, list of `name` and `url` | Terms from a controlled vocabulary, preferably EDAM topics: Bioschemas `about` and Zenodo `subjects` (see [section 13.3](#133-bioschemas)) |
| Other `reuse` fields | No | DOIs and citation (see [section 13](#13-fair-metadata)) |

Dates use `YYYY-MM-DD`.

### 4.2 `team.yml`

| Field | Required | Notes |
|---|---|---|
| `given_names`, `family_names` | Yes | Used for the citation and Zenodo. The display `name` is built from them |
| `roles` | Yes, non-empty list | `Training lead`, `Instructor` and/or `Contributor` |
| `affiliation` | Yes | |
| `email` | No | Required when `course_contact: true` |
| `course_contact` | No | At least one member must have `course_contact: true` and an email |
| `orcid` | No | Full URL or bare ORCID; validated |
| `citation_author` | No | `false` leaves the person out of the citation; they become a Zenodo contributor instead (default `true`) |
| `job_title`, `bio`, `linkedin`, `github`, `website`, `image` | No | Team page; `image` also on the Overview team preview |

These fields belong to each entry in `team.members`. An optional `team.intro` is shown at the top of the Team page.

A `name` field is still accepted for older data files. In that case the last word is used as the family name.

### 4.3 `website.yml`

Contains the navbar logos, welcome section, registration banner, quick-link page definitions, footer and content sections, and two switches:

| Field | Notes |
|---|---|
| `template` | `true` on `release-0000` in the template repository: the Overview shows the "Want to use this template?" banner. `false` for a training |
| `previous_instance_banner` | `true` (default) shows the older-instance banner once a newer instance is current (see [section 6.7](#67-older-instance-banner)). `false` never shows it, for example for self-paced training that stays valid |
| `footer.repository.url` | Optional. Used to work out the website address of the instance (see [section 13.1](#131-instance-identity)). When empty, the address is worked out from the repository (`GITHUB_REPOSITORY`, or the local `origin` remote). When given, it must be a GitHub repository address (`https://github.com/<owner>/<repo>`) |
| `pages` | The quick-link cards. Content and Syllabus are always shown, with default links when their entry is missing. The other pages only get a card when they have an entry here |

The footer takes the organisation from `course.organizers` and the licence from `course.reuse`. The old keys `footer.organisation` and `footer.licence` are no longer used: when present, the render prints a note that they can be deleted.

The top-level `content` mapping in the same file defines the content sections (see [section 8.1](#81-structure)).

## 5. Page availability and navigation

`render_course.py` calculates `available_pages`, which controls which optional pages appear in the navbar and the quick links. **An optional page is only available when it has content to show.**

| Page | Available when |
|---|---|
| Overview, Content, Syllabus, Team | Always |
| Schedule | `schedule.yml` contains events |
| Announcements | `announcements.yml` contains items |
| Practicalities, Preparation, FAQ, Resources | The page renderer produces content below the page header |

For the four information pages, `render_course.py` renders the page first and uses the result: each renderer returns an empty string when there is nothing to show below the header. An introduction on its own therefore does not make a page available. What counts as content:

- **Practicalities:** at least one of venue, transport, accommodation, food or additional information.
- **Preparation:** at least one section with a block that has content.
- **FAQ:** at least one question with both `question` and `answer`.
- **Resources:** at least one resource with a `title`.

The optional data files (`schedule.yml`, `announcements.yml`, `practicalities.yml`, `preparation.yml`, `faq.yml`, `resources.yml`) may be empty, contain only comments, contain only their top-level key (for example `faq:`), or be deleted: `loaders.load_optional` treats all of these as "no content". `course.yml`, `team.yml` and `website.yml` are required.

Empty fields (for example `room:` with no value) are skipped by the renderers rather than shown as text.

Navbar structure: Overview, Content, Schedule (when available), and an Information dropdown with Preparation, Practicalities, Announcements, Resources, Team, Syllabus and FAQ (each when available).

The quick links on the Overview page use the same `available_pages` (see [section 6.4](#64-quick-links)). Deleting an optional `.qmd` file does not remove the page from the navbar or the quick links; it only breaks the link.

## 6. Overview page

The Overview page (`index.qmd`) includes these sections in order.

### 6.0 Template banner

When `website.template` is `true`, the Overview starts with a banner that links to the User Guide. It is only meant for the template's own example instance.

### 6.1 Welcome

Title, dates and location from `course.yml`; welcome title, text and image from `website.yml`. Dates and location are only shown when provided.

### 6.2 Registration banner

| Configuration or state | Result |
|---|---|
| `enabled: false`, or no `opening_date` | No banner |
| Before `opening_date` | "Registration opens soon" with the date |
| Open (on or after opening, before or on closing) | Deadline, fee and link; requires `url` |
| After `closing_date`, `after_closing: "closed"` | Closed message |
| After `closing_date`, `after_closing: "hide"` or omitted | No banner |

A fee is shown when both `cost.amount` and `cost.currency` are given; `cost.note` can be shown on its own.

### 6.3 Next up

Rendered when `schedule.yml` has events. `js/schedule.js` shows the first event whose end time is in the future, with a countdown, and updates every second. An event with `content` links to its content page.

### 6.4 Quick links

Up to four cards, in this priority: Content, Syllabus, Schedule, Practicalities, Preparation, Resources, FAQ. Content and Syllabus are always shown; the others only when they are in `available_pages`, so a quick link never points to a page that is missing from the navbar. Titles, descriptions, icons and links come from `website.pages`.

### 6.5 Announcements and team preview

Announcements show the two newest items, or "No active announcements." The team preview shows up to two people: training leads first, then instructors. Contributors are not shown.

### 6.6 Bioschemas markup

`index.qmd` includes `_generated/bioschemas.html` in its `<head>` (see [section 13.3](#133-bioschemas)). No other page has the markup. On `release-0000` the file is empty: the template's example instance is not published as a real course.

### 6.7 Older-instance banner

Every page of an instance (normal pages through the navbar, content pages through `content-navbar.html`) contains a hidden banner: "This is an older instance of this training", with a link to the current instance. A small script reads `instances.json` from the root of the website, which the landing page deployment publishes from `data/instances.yml` on `main`. When this instance is listed with `status: previous`, the banner appears, linking to the instance with `status: current`.

Nothing needs to change on the instance branch: setting a newer instance to `current` on `main` is enough. Without `instances.json` (in the local preview, or before the landing page is published) the banner stays hidden. `website.previous_instance_banner: false` leaves the banner out completely.

### 6.8 Browser tab titles

`page_title.py` adds a script to every page that sets the browser tab title to "Page – Training title", and to the training title only on the Overview. The page name comes from the navbar, so it matches what visitors see; content pages use their own front matter title. The en dash is written as `\u2013`, so the title is correct whatever the page's character set.

## 7. Schedule

Each event in `schedule.yml` has `title`, `type`, `group`, `start` and `end`, and optionally `location`, `people` and `content`. The validator checks every event (see [section 12](#12-validation)) and passes the events on with `start` and `end` as date-times.

`start` and `end` use `YYYY-MM-DDTHH:MM`, with the 24-hour clock. They may be written with or without quotes, and with a space instead of `T`: the validator turns them into date-times either way, and explains the format when a value is invalid.

Events are sorted by `start` and grouped by `group`. The Schedule page shows the training dates and location at the top, a list of groups on the left, and one group at a time on the right; the first group is shown when the page opens (`js/schedule.js`). Each group is labelled with its name and the date of its first event.

### 7.1 Event types

Supported types: `lecture`, `workshop`, `practical`, `discussion`, `break`, `welcome`, `lunch`, `presentation`, `assessment`, `group-work`, `exercise`, `consultation`, `quiz`, `feedback`, `seminar`.

Underscores in a type are converted to hyphens. Each type has a `.course-type-<type>` class in `styles.css` that only sets two variables:

```css
.course-type-workshop {
    --course-type-bg: #eef6e8;
    --course-type-color: #5f7f15;
}
```

Both the badge and the timeline dot read these variables. The schedule renderer puts the type class on both the badge and the event row. To add a type, add one class with its two variables. Unknown types get a grey badge.

### 7.2 Timeline layout

The time column width, row padding and dot size are CSS variables on `.course-schedule-event`. The position of the timeline dots and lines is calculated from them, so changing the column width or padding moves the timeline automatically.

## 8. Content pages

### 8.1 Structure

`website.yml` defines the content sections:

```yaml
content:
  sections:
    - id: module-1          # folder name in content/
      label: "Module 1"     # shown in the content navigation
      title: "Introduction" # tooltip
```

Each `id` must match a folder in `content/`; a missing folder stops the render. Only `.qmd` files directly inside a section folder are read, not files in subfolders. Every page needs a `title` in its front matter. Pages are sorted by `order` (a whole number) in their front matter, or alphabetically by filename when no page in the section has `order`. Mixing ordered and unordered pages in one section is an error.

The previous/next links at the bottom of each page follow one sequence through all content: `content/index.qmd` (labelled "Introduction") first, then the pages of each section in the configured order.

### 8.2 How content pages are built

Content pages are plain Markdown, so the site chrome is added through `content/_metadata.yml`:

```yaml
format:
  html:
    toc: true
    toc-depth: 2
    toc-location: right
    toc-title: "On this page"
include-before-body:
  - ../_generated/content-navbar.html
include-after-body:
  - ../_generated/content-next-navigation.html
  - ../_generated/content-footer.html
```

`content-navbar.html` contains the navbar, the grey content navigation and a script that:

- moves the navbar, footer and previous/next links out of Quarto's table-of-contents grid, so they span the same width as on normal pages;
- sets the links and the active state of the navbar, content navigation and previous/next links. Content pages sit at different folder depths, so links and images (`data-course-asset`) are made absolute from the part of the address before `/content/`;
- handles the content navigation dropdowns;
- keeps the table of contents highlighting in step with clicks.

Only `##` headings appear in the table of contents (`toc-depth: 2`).

The navbar links in `content-navbar.html` are written as site-absolute `.qmd` links (`href="/schedule.qmd"`). Quarto turns these into the correct relative link on every page, also in subfolders, so the links work before the script runs and for tools that don't run scripts, such as the weekly link check. Plain relative links (`schedule.html`) would point into the content folder.

### 8.3 Content navigation

The grey content navigation scrolls sideways when the modules do not fit. Because a scrolling container clips its children, the dropdown menus use `position: fixed` and are placed under their button by JavaScript. They are repositioned on scroll and resize.

- **Hover** opens a menu for mouse users only; touch and keyboard users open it with a click or tap.
- **Fades and arrows** appear at an edge when there are more modules in that direction (classes `can-scroll-left` and `can-scroll-right`).
- **On load**, the current module is scrolled into view.

## 9. Syllabus

Generated from `course.yml` and `team.yml`. Sections are shown only when they have content:

| Section | Content |
|---|---|
| Header | Title, subtitle |
| Abstract | Description, keywords |
| Details | Dates, duration, delivery, location, language, credits |
| Learning outcomes | Numbered list |
| Target audience | Audience, expertise level |
| Prerequisites | Knowledge and technical |
| Forms of instruction and examination | Instruction, examination |
| Administration | Organisers, content providers, funders; training leads with affiliation and email |
| Reuse | Licence, DOI, citation |

The DOI and citation are the same as in `CITATION.cff` and the README: the Syllabus uses `concept_doi`, `version_doi` and `citation_text` from `fair.py`.

## 10. Information pages

| Page | Data | Notes |
|---|---|---|
| Preparation | `preparation.yml` | Sections with blocks: `text`, `checklist`, `account`, `hardware`, `software`, `reading`, `callout` (`important`, `note` or `warning`). Consecutive `account` and `software` blocks form grids. Unknown block types are ignored |
| Practicalities | `practicalities.yml` | `intro`, `venue` (with OpenStreetMap embed from `map_url`), `transport`, `accommodation`, `food`, `additional` |
| Announcements | `announcements.yml` | All items, newest first |
| Resources | `resources.yml` | Fixed categories, each a list of titled links |
| Team | `team.yml` | Grouped by role: training leads, instructors, contributors. A person with several roles appears in each group. Course contacts are marked |
| FAQ | `faq.yml` | Accordion |

All information pages share the page header classes (`.course-page-label`, `.course-page-title`, `.course-page-intro`). Preparation and Practicalities share the contact box (`.course-page-contact`).

## 11. Styling

`styles.css` is organised by component and page, with the responsive rules at the end.

### 11.1 Design variables

Defined in `:root`:

| Variable | Purpose |
|---|---|
| `--course-shell-max-width`, `--course-shell-gutter` | Width and side space of navbar, content and footer, on normal and content pages alike |
| `--course-content-padding` | Horizontal padding inside sections; `0.2rem` below 750px |
| `--course-color-primary`, `-link`, `-accent`, `-text`, `-muted` | Main colours |
| `--course-color-border`, `-border-light`, `-surface` | Borders and background surfaces |

Changing a colour or the page width in `:root` updates the whole site.

### 11.2 Shared classes

| Class | Purpose |
|---|---|
| `.course-text-link` | Standard text link with hover underline |
| `.course-page-label`, `.course-page-title`, `.course-page-intro`, `.course-page-intro-narrow` | Information page headers |
| `.course-page-contact` | Contact box |
| `.course-type-*` | Event type colours (see [section 7.1](#71-event-types)) |

### 11.3 Breakpoints

| Width | Purpose |
|---|---|
| 1100px | Large tablets and small laptops |
| 850px | Tablets: two-column layouts become one column |
| 750px | Mobile: page layout, navbar and footer go full width |
| 600px | Small mobile: compact spacing |
| 450px | Very small mobile |

Navbar-specific exceptions: 950px (full logo to symbol logo) and 751px–1200px (extra space beside the navbar title). Use the standard widths for new rules.

### 11.4 Dates

Dates are formatted by `utils.py`: `format_date` gives "14 Jun 2027", and `format_day_month` gives "5 February 2027", or "5 February" without the year. `format_day_month` writes the day number itself, without a leading zero, because the `%-d` format of `strftime` is not supported on Windows. Don't use `%-d` in new code.

## 12. Validation

`validators.py` stops the render with a message that explains how to fix the data.

**`course.yml`**

- The required fields in [section 4.1](#41-courseyml) must be present; `learning_outcomes` and `organizers` must be non-empty lists, and `contact` a mapping with an `email`.
- `start_date`, `end_date` and `reuse.release_date`, when given, must be valid `YYYY-MM-DD` dates, and `end_date` must not be before `start_date`.
- `reuse.subjects`, when given, must be a list of entries with a `name` and a full `url` starting with `http`. The messages explain the common mistakes, such as a bare EDAM code like `topic_0092` instead of the full address.
- `reuse.doi` and `reuse.version_doi`, when given, must be valid DOIs (bare, `doi:` or `https://doi.org/` form).
- `reuse.licence` is required, and must be a licence `fair.py` recognises (such as "CC BY 4.0"), or have its SPDX code in `reuse.licence_id`.

**`team.yml`**

- At least one member is required. Every member needs a name, a non-empty `roles` list with only allowed roles, and an `affiliation`.
- `orcid`, when given, must be a valid ORCID.
- At least one member needs `course_contact: true` and an email, and a contact without an email is an error.
- At least one member must be a citation author (not `citation_author: false`), because `CITATION.cff` and Zenodo need an author.

**`website.yml`**

- `pages`, when given, must be a mapping.
- `template` and `previous_instance_banner` must be `true` or `false`.
- `footer.repository.url`, when given, must be a GitHub repository address. When it is empty and the address can't be worked out either, the render stops and asks for it.

**`schedule.yml`**

- `events` must be a list, and every event a mapping.
- Every event needs `title`, `type`, `group`, `start` and `end`.
- `start` and `end` must be valid date-times (see [section 7](#7-schedule)), and an event must not end before it starts.

Funding is not validated: an entry without a funder is skipped.

### 12.1 Error messages

- **YAML syntax errors** (wrong indentation, a missing colon, an unclosed quote) are reported by `loaders.yaml_error_message` with the file and line, the line itself, and what to check. For an unclosed quote, the message points to the line where the quote starts. Front matter errors in content pages are reported the same way, by `content.py`.
- **Data errors** raised in `validators.py`, `loaders.py`, `content.py` or `navbar.py` (`DATA_CHECKS` in `render_course.py`) are printed as "Error in the data files: …", and stop the render.
- **Any other exception** is treated as an error in the template's own scripts: `render_course.py` prints "Something went wrong in the template's own scripts…", with a link to the template's issues, and re-raises the exception so the full traceback is shown. Which case applies is decided from the last template script in the traceback.

When adding a check that reports a data mistake, raise `ValueError` from one of the `DATA_CHECKS` scripts, or add the script to `DATA_CHECKS`.

## 13. FAIR metadata

All FAIR metadata is generated by `scripts/renderers/fair.py` from `course.yml`, `team.yml` and `website.yml`.

`fair.py` is the same file on `main`, where the landing page calls it with `scope="course"` to describe the training as a whole (see `docs/developer/landing-runbook.md` on `main`). The instance branches use the default `scope="instance"`. When you change `fair.py`, copy it to the other branch.

| Output | Location | Purpose |
|---|---|---|
| `CITATION.cff` | Repository root | Citation metadata for GitHub and reference managers |
| `.zenodo.json` | Repository root | Metadata for the Zenodo record of each release |
| Bioschemas JSON-LD | `_generated/bioschemas.html`, in the Overview `<head>` | Discovery by training registries such as ELIXIR TeSS |
| Generated README blocks | `README.md` | Training information for people browsing the repository |

Files are only rewritten when their content changes, so a render without data changes produces no new commit.

### 13.1 Instance identity

| Value | Derived from |
|---|---|
| Instance id (`YYMM`) | The `release-YYMM` branch name (`GITHUB_REF_NAME` in GitHub Actions, otherwise the local Git branch) |
| Instance website | `https://<owner>.github.io/<repo>/YYMM/`, from `footer.repository.url`; overridden by `reuse.website_url` |
| Training (landing page) website | The instance website without `YYMM/` |
| Version | `reuse.version`, or the instance id |

When the branch name does not match `release-YYMM` (for example on a feature branch), the instance id and website URL are empty, and the outputs fall back to the repository URL.

### 13.2 DOIs and citation

Each training has one **concept DOI** (`reuse.doi`), which always resolves to the latest instance. Each published instance has its own **version DOI** (`reuse.version_doi`) and `reuse.release_date`, added after its Zenodo release.

- **The most specific DOI** (the version DOI if set, otherwise the concept DOI) is used in `CITATION.cff` (`doi`), the README badge, the README citation and the Syllabus.
- **When both DOIs are set**, `CITATION.cff` lists both under `identifiers`.
- **Authors** are team members ordered training leads, instructors, contributors, excluding those with `citation_author: false`. Duplicate names are listed once.
- **The citation text** is `reuse.preferred_citation` when set, otherwise "Family, I.; Family, I. (year). Title. Version YYMM. DOI or website", with the year taken from `release_date`.
- **The licence identifier** (SPDX, for example `CC-BY-4.0`) comes from `reuse.licence_id`, or is recognised from `reuse.licence`.

### 13.3 Bioschemas

The markup follows the Bioschemas [Course](https://bioschemas.org/profiles/Course/1.0-RELEASE) and [CourseInstance](https://bioschemas.org/profiles/CourseInstance/1.0-RELEASE) profiles: one Course, with this instance nested in `hasCourseInstance`.

All instances of a training share the same Course `@id`: the landing page address with `#course`, also used by the Course markup on the landing page. Registries therefore recognise every instance as a run of the same course. The `@id` never changes: the concept DOI, once there is one, is given as `identifier`. The template's example instance (`0000`) gets no Bioschemas markup. The CourseInstance `@id` is the instance website with `#course-instance`.

| Course field | Source |
|---|---|
| `name`, `description`, `keywords` | `title`, `description`, `keywords` (all required by Bioschemas) |
| `about` | `reuse.subjects`, as `DefinedTerm`s. EDAM terms also get `termCode` (for example `topic_0092`) and `inDefinedTermSet` (`http://edamontology.org`) |
| `url` | Landing page website |
| `identifier` | Concept DOI |
| `license` | `reuse.licence_url` |
| `educationalLevel`, `teaches`, `coursePrerequisites`, `audience` | `expertise_level`, `learning_outcomes`, `prerequisites`, `target_audience` |
| `provider` | `organizers` |
| `creator` | Citation authors |

| CourseInstance field | Source |
|---|---|
| `courseMode`, `location` | `mode`, `location` (both required by Bioschemas) |
| `startDate`, `endDate` | `start_date`, `end_date` |
| `inLanguage` | `language`, as a BCP 47 tag |
| `identifier` | Version DOI |
| `instructor` | All training leads and instructors, including those with `citation_author: false` |
| `organizer`, `funder` | `organizers`, `funding` |
| `url` | Instance website |

Empty values are left out. Test the markup with [validator.schema.org](https://validator.schema.org/) or the TeSS Bioschemas testing tool.

### 13.4 Zenodo and README

**`.zenodo.json`** takes precedence over `CITATION.cff` when Zenodo archives a GitHub release:

| Field | Source |
|---|---|
| `title`, `keywords`, `version` | `title`, `keywords`, version |
| `subjects` | `reuse.subjects`, with `term`, `identifier` (the term's address) and `scheme: url` |
| `upload_type` | `lesson` (fixed) |
| `description` | Description, training dates, website link, and funders (HTML) |
| `creators` | Citation authors, with affiliation and ORCID |
| `contributors` | Members with `citation_author: false`; type from their role (`ProjectLeader`, `ProjectMember` or `Other`) |
| `license` | SPDX identifier, lower case |
| `language` | ISO 639-3 code |
| `related_identifiers` | Instance website (`isSupplementedBy`) |
| `communities` | `reuse.zenodo_communities` |
| `grants` | Funding from funders that Zenodo supports (see [section 13.5](#135-funding)) |

**`README.md`** is filled in through named blocks:

```markdown
<!-- generated:contributors -->
<!-- /generated:contributors -->
```

Only the text between a block's markers is replaced. Supported blocks: `header`, `course-information`, `learning-outcomes`, `contributors`, `citation`, `licence`, `funding`. The funding block was called `acknowledgements` in earlier versions; that name is still accepted, so older READMEs keep working. A block whose data is missing is emptied, heading included. A README without markers is never changed. That is why the template's own README on `release-0000` stays as it is, while a README based on `docs/_template-README.md` is filled in.

### 13.5 Funding

`course.funding` is an optional list of `funder`, `grant_number` and `grant_title`. Every funder appears on the Syllabus, in the README "Funding" section, in the Zenodo description and as Bioschemas `funder`.

Zenodo can only link grants from a fixed list of funders, identified by their funder DOI. `fair.py` adds a grant to `.zenodo.json` `grants` only when it recognises the funder name (`ZENODO_FUNDERS`) and a grant number is given, because an unsupported grant would make Zenodo reject the release. Other funders only appear in the description.

## 14. GitHub Actions

### 14.1 Instance deployment

`.github/workflows/main.yml` runs on pushes to `release-*` branches, and can be started by hand (`workflow_dispatch`). It runs on `ubuntu-22.04` in the shared `deploy-gh-pages` concurrency group, together with the landing page deployment:

1. Check out the release branch.
2. Check that the branch name is `release-YYMM` and derive the output directory (`YYMM`).
3. Set up Python 3.12 and install `requirements.txt` (PyYAML).
4. Set up Quarto 1.3.340 (pinned, the same as on `main`).
5. Render the instance site (`quarto render`, which runs the pre-render script).
6. Commit changed generated metadata files (`CITATION.cff`, `.zenodo.json`, `README.md`) back to the branch, then `git pull --rebase --autostash` and push. `--autostash` is needed because the render also changes tracked files in `_generated/`, and a rebase refuses to run with unstaged changes. Commits pushed with the workflow token do not trigger a new run.
7. Check out `gh-pages`, replace `gh-pages/YYMM/` with `_site/`, and keep `.nojekyll`.
8. Commit and push to `gh-pages`, if anything changed.

The instance deployment only writes to its own `gh-pages/YYMM/` directory. It never changes the landing page or other instances.

The concurrency group uses `cancel-in-progress: true`: a deployment that is still waiting is cancelled when another one starts, also from a different branch ("Canceling since a higher priority waiting request for deploy-gh-pages exists"). Re-run the cancelled job.

### 14.2 Weekly checks

The weekly checks are scheduled workflows on `main`, because GitHub only runs scheduled workflows on the default branch. They also cover the instance branches (see `docs/developer/landing-runbook.md` on `main`):

- the **link check** checks every published page, including `gh-pages/YYMM/`;
- the **spelling check** reads `data/`, `content/`, `instructors/`, `README.md` and the `*.qmd` files in the root of every `release-*` branch.

Both report in one issue in the repository. The ignore files `.lycheeignore` and `.codespell-ignore` live on `main` only.

### 14.3 Local development

Local development uses the same versions as the workflow: Python 3.12 with `requirements.txt`, and Quarto 1.3.340.

```bash
python scripts/preview.py
```

starts the preview. Use it instead of `quarto preview`: Quarto's own preview only reacts to changes in `.qmd` files, while `preview.py` also watches `data/`, rebuilds the generated parts when a data file is saved, and refreshes the page. Stop it with Ctrl+C.

## 15. Publishing a release on Zenodo

1. **One-time setup:** a repository owner switches the repository on in the GitHub section of their Zenodo account.
2. Push the `release-YYMM` branch and wait for the workflow to finish, so `.zenodo.json` is up to date.
3. Create a GitHub release from that branch, with a tag such as `v2505`. Zenodo archives it and assigns a version DOI.
4. Add the concept DOI to `reuse.doi` after the first release only, and the version DOI and date to `reuse.version_doi` and `reuse.release_date`.

When a new instance is branched from an earlier one, empty `version_doi` and `release_date`. Never create a release from `release-0000` or `main`: it would become a version of the training on Zenodo.

## 16. Deployment recovery

If an instance deployment fails or publishes incorrect output:

1. Fix the problem on the `release-YYMM` branch and push again. The workflow replaces `gh-pages/YYMM/` completely.
2. If incorrect files were written outside `gh-pages/YYMM/`, remove only those files in a targeted cleanup commit on `gh-pages`.
3. Check that the landing page and other `gh-pages/YYMM/` directories are intact.

If the "Commit generated metadata files" step fails because the branch changed in the meantime, re-run the workflow. If a deployment was cancelled by another one, re-run it.

## 17. Keeping this specification current

Update this document when a change affects:

- YAML field names, requiredness or validation;
- page availability, navbar or quick-link behaviour;
- renderer inputs or outputs, or generated files;
- the content page structure or navigation;
- schedule event types;
- FAIR metadata mappings;
- the deployment workflow;
- the published files (`resources` in `_quarto.yml`) or the banners.

## 18. Related documentation

- [User Guide](https://scilifelab-training.github.io/scilifelab-training-template-user-guide/): instructions for training organisers.
- `docs/developer/landing-runbook.md` on `main`: landing page architecture, deployment, the weekly checks and template releases.
- `docs/_template-README.md`: README template for training instances.
- `CONTRIBUTING.md`: how to contribute to the training materials.
 