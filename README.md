# Infection Prevention Tools

Rounds Audit is a browser-based observation tool for hand hygiene and transmission-based precautions. Open the [Infection Prevention Tools home page](index.html) and choose [Hand hygiene audit](hand-hygiene-audit.html) to get started. **Try example data** opens a separate practice workspace that resets when you leave it.

## Publish on GitHub Pages

1. Create a GitHub repository for the app. Put the contents of this folder at the repository root, including the `vendor` folder and the empty `.nojekyll` file.
2. In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose your publishing branch (usually `main`) and **/ (root)**, then save.
3. When the deployment finishes, open the URL shown under **Settings → Pages**.

The site is static and uses relative paths. It needs no build, login, database, or external script service. [GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Run a round

1. In **Settings**, add or edit a facility profile and choose its care setting. Tap relevant location suggestions, add all suggestions, or enter the facility’s own ward or area names one per line. Choose **Other or custom** to name a setting yourself. Review staff roles, posted precaution checks, and the reporting minimum.
2. In **Live audit**, choose a staff role. The role stays selected until you tap another one. Choose the facility and ward or area once for the round. Use **Add a location** in the picker to save a new ward or area to the chosen facility. If the location is still blank, the first outcome tap opens the location picker and saves the observation after you confirm.
3. For **Hand hygiene**, select every moment that applies to a single observed opportunity, then choose **Hand rub**, **Soap & water**, or **Missed**. When moments coincide, one action is counted overall and is represented in each applicable moment row. Record opportunities only when the outcome can be observed.
4. For **Precautions**, select the posted type or types and the requirement you observed. Choose **Met**, **Missed**, or **Unable to assess**. The type and requirement stay selected for that person so repeated checks take one tap. Score checks against your facility’s policy.
5. Use **Undo last** to correct the most recent observation. Start a **New round** when you move to a new area or start a new observation period.

Moments 1–5 follow WHO. **Moment 6 · After glove removal** tracks an additional hand hygiene indication. If glove removal and another moment share one hand hygiene opportunity, select both and log the outcome once.

[WHO hand hygiene observation tools](https://www.who.int/teams/integrated-health-services/infection-prevention-control/hand-hygiene/monitoring-tools) · [CDC hand hygiene and glove use](https://www.cdc.gov/clean-hands/hcp/clinical-safety/) · [CDC transmission-based precautions](https://www.cdc.gov/infection-control/hcp/basics/transmission-based-precautions.html)

Care setting choices draw on [CMS provider categories](https://www.cms.gov/training-education/find-provider-type/facilities) and [CDC healthcare setting examples](https://www.cdc.gov/infection-control/hcp/healthcare-personnel-infrastructure-routine-practices/introduction.html). Suggested locations are starting points for building a facility’s audit list.

## Report and export

Choose a measure and group the table by ward or area, facility, role, hand hygiene moment, precaution type, or precaution check. Filter by facility, ward or area, and observation date. Reports keep identical ward names at different facilities separate. **Export Excel** downloads the current table as a filterable `.xlsx` file with its filter choices and reporting minimum.

The default reporting minimum is five distinct people in a single round. For role-only observations, use **Confirm headcounts** to enter the distinct people with assessed opportunities in that round. Enter separate hand hygiene and precaution counts. You can also enter counts by role. Leave uncertain counts blank. A tally applies when the report group contains all the assessments it covers. **Unable to assess** entries are excluded from the headcount and rate. Groups that lack evidence for the minimum omit counts and rates in the table and workbook. Rows grouped by hand hygiene moment or precaution type may overlap.

## Data storage

Live observations and settings are stored in the current browser profile for the current site URL. New audits save role, facility, ward or area, observation date, and selections. The app stores aggregate headcounts for reporting. Earlier observations can still use their temporary person keys as evidence. Use location labels without patient identifiers. The Excel export contains aggregate rows only. GitHub Pages serves the app files and receives no observation records.

Each browser profile has its own dataset. Export reports you need to keep before clearing site data or changing browsers or hosting URLs. Excel exports cannot be imported as source observations. Review intended report audiences and overlapping filters before sharing results, since small-group suppression cannot remove what readers may infer from other reports or outside knowledge.

## Case Tracker

Open the [Case Tracker](case-tracker.html) and select **Upload CSV** to view patient movement timelines, overlapping stays, and shared locations. The tracker processes the file in the browser and keeps transmission notes in that browser profile. Download a timeline PNG, CSV tables, or a standalone HTML copy. The HTML copy contains all imported rows and notes for those patients.
