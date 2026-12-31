# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [0.2.10] - 2026-12-31

### Fixed

- apply the defaults in a sandboxed iframe (#205)

### Changed

- tell to rename a cookie when partitioned changes (#203)
- run the matrix on macos with one node version (#201)

---

## [0.2.9] - 2026-12-29

### Fixed

- keep the reflected class when a render changes the html classname (#197)

---

## [0.2.8] - 2026-12-29

### Fixed

- apply reflections again when the snapshot changes (#190)
- keep the class when a refresh renders another html classname (#188)

### Changed

- tell to rename a cookie when its domain or path changes (#194)
- make the quick start build in new next.js apps (#192)

---

## [0.2.7] - 2026-12-23

### Fixed

- keep the server html of suspense boundaries that hydrate late (#181)

### Changed

- warn about percent signs in cookies set by next.js middleware (#183)

---

## [0.2.6] - 2026-12-22

### Fixed

- warn when a server cookie breaks the __Host- prefix rules (#172)
- read a json value that makes the schema throw as the default (#174)

### Changed

- support the theme preset in the pages router (#178)
- warn about async pref.json schemas (#176)

---

## [0.2.5] - 2026-12-16

### Fixed

- align the server cookie checks with the browser limits (#153)

### Changed

- raise the contrast of secondary text (#163)
- keep the keyboard focus out of the hidden sidebar (#161)
- correct the next-themes migration checklist (#157)
- name the icon links and add the page landmarks (#159)
- add a next-themes migration checklist and the props that differ (#155)

---

## [0.2.4] - 2026-12-09

### Changed

- add search keywords to the package manifest (#144)
- add canonical urls, link preview tags, robots.txt and a sitemap (#142)
- skip the class and attribute write when a reflected pref did not change (#140)
- run the e2e suite against next 16.5.0 (#138)
- run only the e2e jobs of the app a change touches and none for demo/gif (#136)

---

## [0.2.3] - 2026-12-02

### Fixed

- run the development checks in the browser under vite (#127)

---

## [0.2.2] - 2026-12-01

### Added

- warn in development when toCookie() builds a cookie that needs secure (#124)

### Changed

- run only the jobs a pull request can affect and never fail the changelog pre-check (#120)
- bump cross-spawn for the audit and drop the picomatch exception (#122)

---

## [0.2.1] - 2026-11-30

### Added

- warn in development when the browser drops a written cookie (#113)

### Changed

- bring the roadmap up to 0.2.0 (#117)
- show how to write a pref with a set-cookie header (#115)
- bump the demo to the released version after a release (#105)

---

## [0.2.0] - 2026-11-19

### Breaking

- move prefsScript to cookie-prefs/script (#78)

### Added

- export usePrefs from cookie-prefs/react (#100)
- add the usePrefs hook (#93)
- manage the theme-color meta tag (#92)
- add a server-side getTheme helper (#89)
- migrate renamed enum values with .migrate() (#85)

### Fixed

- keep the other tab in sync when the broadcast outruns the cookie (#101)

### Changed

- run the e2e jobs in the playwright container image (#103)
- cover cross-tab sync without cookiestore in e2e (#97)
- add the criteria for 1.0 (#96)
- add a react router v7 ssr app to the e2e suite (#88)
- run the e2e suite in firefox and webkit (#84)
- watch the demo apps with dependabot (#81)

---

## [0.1.3] - 2026-11-18

### Changed

- add the demo gif, a live demo link and a when-to-use table to the readme (#74)
- add a live demo app (#70)
- allow the unpatched picomatch advisory in the dependency audit (#72)

---

## [0.1.2] - 2026-11-17

### Fixed

- survive throwing and re-entrant listeners, isolate server reads and align the cookie readers (#68)
- refresh a cookie only when it holds the value; keep __proto__ themes in the script (#67)

### Changed

- type-check the e2e specs (#66)
- win back size headroom in every entry (#62)
- run the e2e suite against next 14, 15 and 16 (#58)

---

## [0.1.1] - 2026-11-17

### Changed

- say that toCookie() maxAge is in seconds, unlike Express (#54)
- add a downloads badge and a preview image (#52)

---

## [0.1.0] - 2026-11-17

### Added

- add the next-themes compatible ThemeProvider and useTheme (#23)
- implement usePref, the providers and getPrefs (#14)
- implement parsers, cookie codec, store and cross-tab sync (#8)
- define the public api types (#6)

### Fixed

- keep react from rewriting the hydrated script under trusted types (#47)
- treat a null prefix as not set and pin that null options are ignored (#44)
- ignore undefined cookie options and read the enum value map by own keys (#42)
- refresh only long-lived cookies and import next/headers.js (#41)
- parse the raw cookie header and read same-request writes; fix types and the manifest (#32)
- refresh cookies for safari, freeze the script and add cookie options (#31)
- fix stale reflection, cookie read errors and script parity (#29)
- re-apply reflection without running a script (#21)
- keep reflection config on the handle (#18)

### Changed

- add the npm badge (#50)
- build before publishing and prepare the first release (#40)
- move internals to src/core and tests to __tests__ (#36)
- shorten the readme and move the details to guides (#35)
- write the readme for the first release (#33)
- fix the first release and publish before tagging (#28)
- run the tests against react 18 (#20)
- bump the actions group across 1 directory with 2 updates (#1)
- add readme and community files
- add test matrix and github templates

---
