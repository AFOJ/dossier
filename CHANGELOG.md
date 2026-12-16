# Changelog

## [2.0.0](https://github.com/AFOJ/dossier/compare/dossier-v1.10.0...dossier-v2.0.0) (2026-12-16)


### ⚠ BREAKING CHANGES

* move workspace routes under `/app` with legacy redirects ([#62](https://github.com/AFOJ/dossier/issues/62))
* make document dates consistent ([#59](https://github.com/AFOJ/dossier/issues/59))

### Features

* move workspace routes under `/app` with legacy redirects ([#62](https://github.com/AFOJ/dossier/issues/62)) ([9b524e2](https://github.com/AFOJ/dossier/commit/9b524e21060cda03d74f03e82613486c350eaf06))


### Bug Fixes

* make document dates consistent ([#59](https://github.com/AFOJ/dossier/issues/59)) ([41c0894](https://github.com/AFOJ/dossier/commit/41c08946c0f7361b2e0e789cdb671ebdc5a3767d))
* standardise phone number entry process ([#61](https://github.com/AFOJ/dossier/issues/61)) ([112cae4](https://github.com/AFOJ/dossier/commit/112cae4a35ebd74fd585cf70d22b7293c244f99c))

## [1.10.0](https://github.com/AFOJ/dossier/compare/dossier-v1.9.0...dossier-v1.10.0) (2026-11-17)


### Features

* add dark mode and theme preference support ([#56](https://github.com/AFOJ/dossier/issues/56)) ([de6c66f](https://github.com/AFOJ/dossier/commit/de6c66f00a60dd95670ea1be2c666da6016bf303))


### Bug Fixes

* make document title defaults optional and reset inactive PDF edits ([#57](https://github.com/AFOJ/dossier/issues/57)) ([42525b1](https://github.com/AFOJ/dossier/commit/42525b1dc48b017986a8c9ffc9b6225b9aa71278))

## [1.9.0](https://github.com/AFOJ/dossier/compare/dossier-v1.8.0...dossier-v1.9.0) (2026-11-02)


### Features

* introduce tabbed settings and grouped preferences ([#52](https://github.com/AFOJ/dossier/issues/52)) ([5551edc](https://github.com/AFOJ/dossier/commit/5551edc9468c7ba0f92ddf1ec92adef732070e55))


### Bug Fixes

* improve social link layouts and mobile navigation layering ([#50](https://github.com/AFOJ/dossier/issues/50)) ([e211314](https://github.com/AFOJ/dossier/commit/e211314e8ab59ec0390eba3ae389c3bb724577ca))
* prevent loading placeholders flashing during sidebar navigation ([#53](https://github.com/AFOJ/dossier/issues/53)) ([a10e801](https://github.com/AFOJ/dossier/commit/a10e801d766fb6bab4b3bade3b38de4efba51f37))

## [1.8.0](https://github.com/AFOJ/dossier/compare/dossier-v1.7.0...dossier-v1.8.0) (2026-10-29)


### Features

* add accessible context headers to document forms ([#48](https://github.com/AFOJ/dossier/issues/48)) ([a825c82](https://github.com/AFOJ/dossier/commit/a825c824a3ede890e18fecc04fc6b5bf2a55c010))
* add new project section to resumes ([#46](https://github.com/AFOJ/dossier/issues/46)) ([194cb81](https://github.com/AFOJ/dossier/commit/194cb81c01fe8c70b5a9f658a69d7964cd2df6a1))
* improve onboarding experience ([#49](https://github.com/AFOJ/dossier/issues/49)) ([27fffe4](https://github.com/AFOJ/dossier/commit/27fffe40de501e4db68bfe1998223c37a3048ef5))


### Bug Fixes

* preserve sidebar navigation when page content fails ([#47](https://github.com/AFOJ/dossier/issues/47)) ([019ac9c](https://github.com/AFOJ/dossier/commit/019ac9c3960212aa1c03bc73b71d4744bf64e560))
* prevent accidentally closing document preview modals ([#44](https://github.com/AFOJ/dossier/issues/44)) ([8aa99ba](https://github.com/AFOJ/dossier/commit/8aa99ba5839ba1cf0f70ca134eec1bdf2a36f9dd))


### Performance Improvements

* load page components on demand ([#6](https://github.com/AFOJ/dossier/issues/6)) ([600b701](https://github.com/AFOJ/dossier/commit/600b7011302aabef3fce62a3ddad610668b912f1))

## [1.7.0](https://github.com/AFOJ/dossier/compare/dossier-v1.6.1...dossier-v1.7.0) (2026-10-11)


### Features

* add Settings page with document defaults and filename formats ([#43](https://github.com/AFOJ/dossier/issues/43)) ([d0ec2f2](https://github.com/AFOJ/dossier/commit/d0ec2f28f7558917a3be819c1d3e1b3ded11b42c))


### Bug Fixes

* warn before leaving a form with unsaved changes ([#41](https://github.com/AFOJ/dossier/issues/41)) ([9f94e40](https://github.com/AFOJ/dossier/commit/9f94e403d8d63d85bafbbb7f3d73e3df81a6a13b))

## [1.6.1](https://github.com/AFOJ/dossier/compare/dossier-v1.6.0...dossier-v1.6.1) (2026-10-03)


### Bug Fixes

* keep resume list item keys stable while editing ([#37](https://github.com/AFOJ/dossier/issues/37)) ([077b857](https://github.com/AFOJ/dossier/commit/077b8579e551da89125f52e44f9a0a5c6508836e))
* make resume structure changes recoverable ([#39](https://github.com/AFOJ/dossier/issues/39)) ([76599e7](https://github.com/AFOJ/dossier/commit/76599e704da424a713010fa56cdb4e8a9ca93955))
* prefill contact details from the profile when editing a synced document ([#40](https://github.com/AFOJ/dossier/issues/40)) ([bcfb2c2](https://github.com/AFOJ/dossier/commit/bcfb2c27d4fa5f0db560092f658432a79d9cdae6))

## [1.6.0](https://github.com/AFOJ/dossier/compare/dossier-v1.5.0...dossier-v1.6.0) (2026-09-28)


### Features

* add a tag management page for resumes and cover letters ([#36](https://github.com/AFOJ/dossier/issues/36)) ([504405a](https://github.com/AFOJ/dossier/commit/504405ac806601419afd5cf5c1e0b2d2065046f2))


### Bug Fixes

* focus first input when adding content ([#34](https://github.com/AFOJ/dossier/issues/34)) ([ee3c5f0](https://github.com/AFOJ/dossier/commit/ee3c5f023b2d08b9b509c4b40b98bdace858d1ee))

## [1.5.0](https://github.com/AFOJ/dossier/compare/dossier-v1.4.0...dossier-v1.5.0) (2026-09-18)


### Features

* add landing page ([#29](https://github.com/AFOJ/dossier/issues/29)) ([6fb7876](https://github.com/AFOJ/dossier/commit/6fb7876916faf39934f68e2b81f8c0397b067928))
* add optional date to cover letters ([#33](https://github.com/AFOJ/dossier/issues/33)) ([387cf51](https://github.com/AFOJ/dossier/commit/387cf5129516f59817d29d8f460360bcf40f60cf))
* implement drag-and-drop reordering for sections ([dbb5b53](https://github.com/AFOJ/dossier/commit/dbb5b5376e076d69218ee30007ccfde97ca29a5c))


### Bug Fixes

* point wrong-type exports to the correct import page ([#32](https://github.com/AFOJ/dossier/issues/32)) ([ec0ae89](https://github.com/AFOJ/dossier/commit/ec0ae89d28f5e90e7358afa27bcb4959f5bc50a4))

## [1.4.0](https://github.com/AFOJ/dossier/compare/dossier-v1.3.0...dossier-v1.4.0) (2026-09-15)


### Features

* add cover letter management ([#24](https://github.com/AFOJ/dossier/issues/24)) ([9f440ed](https://github.com/AFOJ/dossier/commit/9f440edbefde9b1c1dc3b6d9f846921bc06e5cac))


### Bug Fixes

* include cover letters in profile export/import ([#28](https://github.com/AFOJ/dossier/issues/28)) ([20adbd6](https://github.com/AFOJ/dossier/commit/20adbd6fbea33c653b732c863f5eb9a070f7cef1))
* remove cover letter sign-off field ([#27](https://github.com/AFOJ/dossier/issues/27)) ([bd22561](https://github.com/AFOJ/dossier/commit/bd225614ad609a62ae17c6b7de2d3861c022b5d2))
* setup cache invalidation on profile edits ([#26](https://github.com/AFOJ/dossier/issues/26)) ([6599c26](https://github.com/AFOJ/dossier/commit/6599c262441278eff556581bd62d20f00b81800a))

## [1.3.0](https://github.com/AFOJ/dossier/compare/dossier-v1.2.0...dossier-v1.3.0) (2026-09-12)


### Features

* restore shareable URLs for the resume list ([#22](https://github.com/AFOJ/dossier/issues/22)) ([fb97ff5](https://github.com/AFOJ/dossier/commit/fb97ff5695c76263d5d120b810332e8499bee145))

## [1.2.0](https://github.com/AFOJ/dossier/compare/dossier-v1.1.0...dossier-v1.2.0) (2026-09-11)


### Features

* add bulk operations for resume management ([#20](https://github.com/AFOJ/dossier/issues/20)) ([f3a7c2c](https://github.com/AFOJ/dossier/commit/f3a7c2cf6c2dd684784800de70cba37a77204286))

## [1.1.0](https://github.com/AFOJ/dossier/compare/dossier-v1.0.1...dossier-v1.1.0) (2026-09-08)

### Features

- add support for flexible list section for resumes ([#18](https://github.com/AFOJ/dossier/issues/18)) ([2374ef3](https://github.com/AFOJ/dossier/commit/2374ef323bcc35018d99ce0009d2448a47d5d647))

### Bug Fixes

- address minor UI inconsistencies ([fb58a18](https://github.com/AFOJ/dossier/commit/fb58a1859efccc3639de476af27f7133a1af7c96))
- run wrangler directly to avoid Node 20 action deprecation ([252d818](https://github.com/AFOJ/dossier/commit/252d81883d03782c5fc769192fe3e6a759f2ebe6))
- show validation error when experience section has no roles ([d8ecfed](https://github.com/AFOJ/dossier/commit/d8ecfeda6605e48af378eabc7f1c384d79703c15))
- standardise card appearances across the app ([e0a8797](https://github.com/AFOJ/dossier/commit/e0a87974bcc9d5111b11b79efbb1967233df592e))
- standardise upload drop zone with empty state style ([76a2ed9](https://github.com/AFOJ/dossier/commit/76a2ed9a779b02eb2a5b254949543d9d03b29287))
- use career documents wording in profile copy ([6847130](https://github.com/AFOJ/dossier/commit/6847130b9c27ac8e57b7891435cc59b55ec973ef))

## [1.0.1](https://github.com/AFOJ/dossier/compare/dossier-v1.0.0...dossier-v1.0.1) (2026-09-04)

### Bug Fixes

- deploy to Cloudflare from release workflow ([760dd14](https://github.com/AFOJ/dossier/commit/760dd14bdf6d8303153eca99c184787d9cc98a49))

## [1.0.0](https://github.com/AFOJ/dossier/compare/dossier-v0.2.0...dossier-v1.0.0) (2026-09-04)

### ⚠ BREAKING CHANGES

- dossier is now live; pushes to main no longer suffice for publishing, releases trigger production deploys.

### Features

- go live with Cloudflare Workers deploys on release ([5abb425](https://github.com/AFOJ/dossier/commit/5abb425c60e08c8c036ff632610e42c153a54360))

### Bug Fixes

- accept explicit null contact in resume payload schema ([67192aa](https://github.com/AFOJ/dossier/commit/67192aa756a71c4d7571298bff0bc5652a2916d0))
- allow section-less resumes to round-trip through export and upload ([6a96d17](https://github.com/AFOJ/dossier/commit/6a96d17c38cc765e0276cfaf75a34cc2c493474a))
- preserve unsynced contact on resume upload, import and duplicate ([6b0ed8a](https://github.com/AFOJ/dossier/commit/6b0ed8aa8441df54a078e07ccde736fbd02d61fd))
- require a role per company and default new roles to not present ([4017005](https://github.com/AFOJ/dossier/commit/4017005e589ad6a500f3a3675eec3551bfc0b10f))
- resume upload round-trip, role defaults and company guardrails ([8c74144](https://github.com/AFOJ/dossier/commit/8c741443fba034282439b9760f71a985d0209613))

## [0.2.0](https://github.com/AFOJ/dossier/compare/dossier-v0.1.0...dossier-v0.2.0) (2026-09-04)

### Features

- add JSON data export and update delete copy to recommend exporting ([c256549](https://github.com/AFOJ/dossier/commit/c25654953c0d707aa57978b7f0cdd907a41fbc97))
- add profile page with editing, export stub, and delete flow ([590260a](https://github.com/AFOJ/dossier/commit/590260a94cd8d647f2ff147fbe015c86b7fabcf7))
- add resume JSON upload functionality ([#12](https://github.com/AFOJ/dossier/issues/12)) ([26695eb](https://github.com/AFOJ/dossier/commit/26695eba14ee5f22752230ba47e1cbd59b3f606c))
- add resume previews ([#11](https://github.com/AFOJ/dossier/issues/11)) ([42e1669](https://github.com/AFOJ/dossier/commit/42e16693c36936490ade22627c8309365641358f))
- add toast system with stacked notifications ([590812d](https://github.com/AFOJ/dossier/commit/590812d35954292ef7e6b8f9412c253f9aa218f4))
- add toast system with stacked notifications ([746ea9b](https://github.com/AFOJ/dossier/commit/746ea9bb4359baf3771c7d0fbd04ad8a2043fcac))
- edit resume page with guardrails and builder polish ([#10](https://github.com/AFOJ/dossier/issues/10)) ([ffbffef](https://github.com/AFOJ/dossier/commit/ffbffef941878ea26fbaaa67bd64067d359ca2cb))
- profile management with editing, data export/import, and deletion ([cb31ff8](https://github.com/AFOJ/dossier/commit/cb31ff842cb985458f1c75782f74b6e28f7323df))
- resume creation page with section builders ([#8](https://github.com/AFOJ/dossier/issues/8)) ([f6da23e](https://github.com/AFOJ/dossier/commit/f6da23e8b002b5a3835385a37f89991374b44137))
- show toast feedback on resume duplication and deletion ([31429b5](https://github.com/AFOJ/dossier/commit/31429b5f914639b2f59273dd348c899358dd00e9))

### Bug Fixes

- address review feedback on delete dialog and import restore behavior ([2e5944a](https://github.com/AFOJ/dossier/commit/2e5944a76f9647b961dbb76429eeaa75710cd06c))
- render modal provider and toaster within router context ([3b1631b](https://github.com/AFOJ/dossier/commit/3b1631ba2fd56b2f0c2e20636a50e3cfefdd5ed9))
- render spinner during initial loader hydration ([b86c78a](https://github.com/AFOJ/dossier/commit/b86c78a97e2bc6588a42e96b1e504636b629ecb8))
- restore inline error message in delete dialog for persistent feedback ([caa82d6](https://github.com/AFOJ/dossier/commit/caa82d6002f1d258a8c48e6bcbcbe4062393226b))

## 0.1.0 (2026-08-21)

### Features

- add Button component ([7d950f4](https://github.com/AFOJ/dossier/commit/7d950f408c797042d5473a5bef7467a0ebf97747))
- add client-side routing ([38abd57](https://github.com/AFOJ/dossier/commit/38abd57beb5f11017be2772e95f90a76ebc0f427))
- add customizable dismissal options for modals ([842ed0f](https://github.com/AFOJ/dossier/commit/842ed0fd84ee52c260eeffb323554fda5b837659))
- add delete resume functionality with confirmation modal ([8bcc720](https://github.com/AFOJ/dossier/commit/8bcc720296d5d03207b1ec6c3f6249393332f9a4))
- add error handling for non-existent routes with ErrorBoundary ([ac88b68](https://github.com/AFOJ/dossier/commit/ac88b68a39e68a919e72464629a149a14105f00d))
- add Field and Input components ([b4668fe](https://github.com/AFOJ/dossier/commit/b4668fe9212b38fd75c8df135729858555f757dd))
- add Inter and Google Sans font families ([e34a589](https://github.com/AFOJ/dossier/commit/e34a58964fa4174193a12c5f1e99d7cdfbc648ae))
- add profile and resume data models with CRUD operations ([bab6809](https://github.com/AFOJ/dossier/commit/bab680959c9d332705a2d092191a5dd80b9465db))
- add responsive sidebar layout for protected routes ([be5c9dc](https://github.com/AFOJ/dossier/commit/be5c9dcd1632e16467ed1097f59838316af38a7a))
- add SearchInput component ([20627b3](https://github.com/AFOJ/dossier/commit/20627b37d469be4e2a7e813343237d158ba6172f))
- add Typography components for headings and subheading ([5508f1c](https://github.com/AFOJ/dossier/commit/5508f1cf6cfee916e7c11bf31c534726774a4660))
- add usePageTitle hook and integrate it into CreateProfilePage ([7a124b9](https://github.com/AFOJ/dossier/commit/7a124b9faaf463f7bd8a0d778324e0546565caf4))
- add utility functions for class name merging with clsx and tailwind-merge ([a9c90f0](https://github.com/AFOJ/dossier/commit/a9c90f0505e625fed7993edef0f2b2d0ad403233))
- enhance social link inputs with error handling ([5c2fe5b](https://github.com/AFOJ/dossier/commit/5c2fe5b22aa76458d91b711bce60fc076e78130c))
- implement ErrorBoundary component and integrate it into routing ([b542a50](https://github.com/AFOJ/dossier/commit/b542a5059a39757b8360255b33c790f2a9d3326a))
- implement imperative modal ([28307e9](https://github.com/AFOJ/dossier/commit/28307e9fc63f773dc11d45ade7081480ceb058c8))
- implement profile submission logic with error handling ([658416c](https://github.com/AFOJ/dossier/commit/658416cc162a8e928fdec71342c5e661d9429aef))
- implement protected route data hook and loaders for routing ([18d010c](https://github.com/AFOJ/dossier/commit/18d010cf34f989a80fb4f2dd69a40b277d0de9ac))
- implement resume pagination and listing functionality ([a6fad62](https://github.com/AFOJ/dossier/commit/a6fad62e2c2daaaef6f28fe0c76223100a9a47b4))
- integrate Zod for form validation in profile creation ([fa7445a](https://github.com/AFOJ/dossier/commit/fa7445abdaa2165e168f4e9299d4217165078bd4))
- replace Hugeicons with custom isometric icons for empty states ([d9c5a9d](https://github.com/AFOJ/dossier/commit/d9c5a9d9b6c22e3bc7f8894667fcea6a5dbb16f1))
- scaffold create, edit, upload, and view resume pages and profile page ([878e55c](https://github.com/AFOJ/dossier/commit/878e55c36f76b974bacd56d4cfd179314dace12a))
- **wip:** implement profile creation page with form handling and validation ([d0cc394](https://github.com/AFOJ/dossier/commit/d0cc394135051f0124e98a609b93606558937944))

### Bug Fixes

- configure release-please via config and manifest files ([84f55ea](https://github.com/AFOJ/dossier/commit/84f55eaf084f5fd93614c53c07eb65720ac80508))
- correct field registration for Job Title ([a5d0d2c](https://github.com/AFOJ/dossier/commit/a5d0d2c95e48893939ec9f65fccf57102fdc6801))
- set document title on the error boundary page ([dbf0650](https://github.com/AFOJ/dossier/commit/dbf065087564cc029b76a8de9be6a9e8e72f562d))
- update primary button background color for better visibility ([cc6f3f4](https://github.com/AFOJ/dossier/commit/cc6f3f4da56f2e019cc3a1a2dacef813c7f34265))
- **wip:** stabilise resume list search and loading states ([e998c16](https://github.com/AFOJ/dossier/commit/e998c16209af90fe269906f6cce48939fc18a190))
- wrap long search queries in no-results state to prevent overflow ([07ee1e8](https://github.com/AFOJ/dossier/commit/07ee1e838fa1b92b22a61b47d1f8f2203aeaa05f))
