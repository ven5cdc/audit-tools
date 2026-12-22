# Infection Prevention Tools

Rounds Audit is a browser-based observation tool for hand hygiene and transmission-based precautions. Open the [Infection Prevention Tools home page](index.html) and choose [Hand hygiene audit](hand-hygiene-audit.html) to get started. **Try example data** opens a separate practice workspace that resets when you leave it.

The home page also links to [EPA Disinfectant Lookup](disinfectant-lookup.html). Enter an EPA registration number or tap **Scan label** and **Open camera**. Fill the guide with the words **EPA Reg. No.** and every digit, including any final group. Keep the **EPA Est. No.** line outside the guide. Hold steady, tilt the bottle away from glare and tap **Read framed line**. You can also choose a photo. Use **Adjust frame** to tap the number, zoom and drag the photo into place.

The scanner reads images on your device and discards them when you close it. It suggests a number only if multiple readings agree and the primary registration appears in the saved EPA lists. The lists do not verify distributor suffixes. Compare **every digit** with the bottle before selecting **Confirm and look up**. If the photo is unclear, the digits differ or no match appears, retake it or choose **Type number**. Follow the product label and facility policy.

**EPA list matches** shows Yes or No for each list in the app’s snapshot and links to the current EPA list. A No means the registration wasn’t found in that snapshot. Pathogen tiles preview the wet contact time and show the shortest times first. Select a tile to see the matching EPA row and its use directions. When the label gives the same use directions apart from contact time for multiple target pathogens, use the longest of their label contact times. List Q opens emerging virus eligibility and the relevant label directions. After lookup, choose **Add to facility report**. Select or add all wards or areas using the product and use **Additional notes** for details. Open **Facility report** to filter by ward, edit entries, export to Excel, or print and save a PDF. Entries saved before ward selection was added appear under **Unassigned** until you assign wards. Facility entries are saved in the current browser.

The [Isolation Precautions Lookup](isolation-guidelines.html) summarizes selected conditions from CDC’s online Appendix A and disease-specific guidance. Search common names or abbreviations, or filter by precaution type. Each condition links to CDC. The full appendix covers additional conditions.

## Line list creator

Open [Line list creator](line-list.html) and choose **Try example data** for a two-case practice list. Exit the example before creating a real list. Use coded cases and omit names and medical record numbers. Exact dates, locations and free text may still identify people. Use approved devices and storage only.

1. Choose **Add first case**. Keep the suggested code or enter a unique code. Cluster details are optional. Use **New case** to add another person and the case picker to switch between them.
2. Add a **Location** for each individual ward or room stay. Use the first and last calendar day in that location. **Still here** leaves the end date open. **Transfer to another room** closes an ongoing stay on the move date and starts the next one.
3. Add tests by collection date, keeping the result date separate. Use **Care or procedure** to capture encounters such as wound care and optional shared equipment, place or team codes. Use **Key event** to record a milestone and any resulting action. Tap a timeline entry to correct it.
4. A date matching one stay can select it automatically. Check the related stay, especially on transfer days. **Review & export** flags missing links and dates to review. Resolve missing stays and links before export.
5. Choose **Patient Trace timeline CSV** to import the full timeline. Each test or event repeats its stay's location and dates. Stays without events are included once. The file uses ISO dates, carries purpose and result in `test_type`, and adds a dated result event when a result date is recorded. Extra columns retain details the original viewer may omit. Use **Stays only CSV** for overlap analysis, since the original viewer can count repeated stay rows multiple times.

The list stays in the open tab. **Save draft** downloads an unencrypted JSON file for **Open a draft**. Check the download before closing, refreshing or leaving. Use the CSV exports for analysis.

## Publish on GitHub Pages

1. Create a GitHub repository for the app. Put the contents of this folder at the repository root, including the `vendor` folder and the empty `.nojekyll` file.
2. In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose your publishing branch (usually `main`) and **/ (root)**, then save.
3. When the deployment finishes, open the URL shown under **Settings → Pages**.

The site uses relative paths and runs without a build step, login, database or third-party tracking scripts. [GitHub Pages publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### Refresh the EPA lookup data

From this folder, run `pwsh -File tools/refresh-disinfectants.ps1` with access to epa.gov. The script regenerates `disinfectant-data.js` from Lists B, G, H, K, L, M, N, P, Q, and S. Review changes before publishing. The app shows the snapshot date and links directly to EPA for verification.

Photo recognition uses a same-origin [Tesseract.js 6.0.1](https://github.com/naptha/tesseract.js/tree/v6.0.1) browser worker, [Tesseract.js Core 6.0.0](https://github.com/naptha/tesseract.js-core), and the [English language model](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0). Licenses are in `vendor/ocr`. The browser processes photos without uploading them. Use the hosted HTTPS page or a local web server to test scanning. Manual lookup also works from the local HTML file.

## Run a round

1. In **Settings**, add or edit a facility profile and choose its care setting. Tap relevant location suggestions, add all suggestions, or enter the facility’s own ward or area names one per line. Choose **Other or custom** to name a setting yourself. Review staff roles and posted precaution checks.
2. In **Live audit**, select **Ward or area** above the role buttons to switch to a saved location during the round. Open **Location options** to change facilities or add a location. The selected staff role stays active as you move. If the location is blank, the first outcome tap opens the location picker and saves the observation after you confirm.
3. For **Hand hygiene**, select every moment that applies to a single observed opportunity, then choose **Hand rub**, **Soap & water**, or **Missed**. When moments coincide, one action is counted overall and is represented in each applicable moment row. Record opportunities only when the outcome can be observed.
4. For **Precautions**, select the posted type or types and the requirement you observed. Choose **Met**, **Missed**, or **Unable to assess**. The type and requirement stay selected for that role at the current location so repeated checks take one tap. Score checks against your facility’s policy.
5. **Recent activity** shows the latest three observations. Choose **Show all** to review the current round across locations. Tap an entry to edit it, then **Save changes**. Open **Location and date** to correct where or when it happened. The observation stays in its original position. Recheck any headcounts affected by a change in which observations they cover. The red **×** removes an entry. **Restore** briefly lets you recover it and any affected headcounts.
6. Use **Undo last** to correct the most recent observation. Start a **New round** when you begin a separate observation period.

Moments 1–5 follow WHO. **Moment 6 · After glove removal** tracks an additional hand hygiene indication. If glove removal and another moment share one hand hygiene opportunity, select both and log the outcome once.

[WHO hand hygiene observation tools](https://www.who.int/teams/integrated-health-services/infection-prevention-control/hand-hygiene/monitoring-tools) · [CDC hand hygiene and glove use](https://www.cdc.gov/clean-hands/hcp/clinical-safety/) · [CDC transmission-based precautions](https://www.cdc.gov/infection-control/hcp/basics/transmission-based-precautions.html)

Care setting choices draw on [CMS provider categories](https://www.cms.gov/training-education/find-provider-type/facilities) and [CDC healthcare setting examples](https://www.cdc.gov/infection-control/hcp/healthcare-personnel-infrastructure-routine-practices/introduction.html). Suggested locations are starting points for building a facility’s audit list.

## Report and export

Choose a measure and group the table by ward or area, facility, role, hand hygiene moment, precaution type, or precaution check. Filter by facility, ward or area, and observation date. Reports keep identical ward names at different facilities separate. **Export Excel** downloads the current table as a filterable `.xlsx` file with its filter choices.

In either audit app, **Reports → Email results** previews the filtered results and opens a draft in your email app. **Copy report** copies the full text for pasting into another email app or for sharing longer reports.

Every group with assessed opportunities shows its results. Use **Record headcounts** if you know how many distinct people were assessed at a location. You can enter separate counts for hand hygiene and precautions and add counts by role. A tally applies when the report group includes every assessed opportunity it covers. Reports show the largest verified headcount from one location in a round. **Unable to assess** entries are excluded from the headcount and rate. Rows grouped by hand hygiene moment or precaution type may overlap.

## Data storage

Live observations and settings are stored in the current browser profile for the current site URL. New audits save role, facility, ward or area, observation date, and selections. The app stores aggregate headcounts for reporting. Earlier observations can still use their temporary person keys as evidence. Use location labels without patient identifiers. The Excel export contains aggregate rows only. GitHub Pages serves the app files and receives no observation records.

Each browser profile has its own dataset. Export reports you need to keep before clearing site data or changing browsers or hosting URLs. Excel exports cannot be imported as source observations. Review small groups and overlapping filters before sharing to protect staff privacy.

In Hand Hygiene and in Fluorescent markers mode, **Reports → Reset audit data** clears that audit's results in the current browser after confirmation. In ATP testing mode, **Reports → Reset ATP readings** clears ATP results. Reuse your facility and other saved choices for the next audit.

In Hand Hygiene, use **Add facility** in **Live audit** to save and switch to a facility during the round. In **Settings → Facilities and locations**, add or edit a facility’s wards or remove it from the picker. In **Observation lists**, use **Use defaults** for an individual list and choose **Save lists** to apply it. Previously recorded locations and labels are available in reports.

## Environmental Cleaning Audit

Open [Environmental Cleaning Audit](fluorescent-marker-audit.html) from the home page and choose **Fluorescent markers** or **ATP testing**. Both modes use the saved locations and surface names in this browser.

### Fluorescent markers

In **Mark surfaces**, use **Add facility** to save a facility and its wards in advance. Choose or type the facility. If it has saved wards, use the **Ward or area** dropdown or choose **Add a ward or area** to type a new one. Enter an optional room or zone and select the surfaces you marked. Use **Manage custom surfaces** to remove a surface choice. Save one placement per marked spot.

In **Mark surfaces → Manage saved locations**, remove a facility, ward, room, or all location suggestions. **Manage custom surfaces** also lets you clear all custom surface choices. Report groups still use the locations and surfaces recorded on each placement.

In **Check results**, set **Assessment date** to the day you checked the surface, then record what remains. A marker placed on Monday can be assessed on Tuesday. Use **Reviewed** to correct a result or edit its assessment date. In **Reports**, choose **Date placed** or **Date assessed** under **Filter dates by**, then enter an optional **Start date** or **End date**. Both dates are included. Group results by facility, ward, surface, cleaning type, date placed, or date assessed and export the filtered table to Excel. The full-removal rate divides fully removed placements by assessed placements. Pending and unable-to-assess placements have separate counts.

After selecting surfaces, use **Add before photos** to capture or choose an image of each marked spot. Save the placements to keep their photos. In **Check results**, use **Add photos** or **Add after photo** on a placement. Use **View photos** to review or replace a completed pair. Frame the surface only and use the same angle for both images. The app saves resized copies in this browser.

**Reports → Photo report** shows side-by-side images and results for photographed placements within the current facility, ward, and date filters. **Download HTML** saves a self-contained report with the photos embedded. **Print / Save PDF** opens the print dialog. Export the report before clearing browser data or resetting the audit when you need to retain it.

The audit is saved in the current browser. **Try example data** opens a practice workspace. The report measures marker removal on checked spots. [CDC environmental cleaning monitoring guidance](https://www.cdc.gov/healthcare-associated-infections/hcp/cleaning-global/procedures.html)

### ATP testing

In **Record ATP**, choose a saved facility or use **Add facility** to enter its wards. Choose a saved ward or add one for this test. You can also select or add a surface and manage the saved locations and surfaces shared by both audit modes.

In **Record ATP**, save one post-cleaning reading in relative light units (RLU) per surface. Add a pre-cleaning reading if your protocol calls for paired testing. Enter the highest passing RLU for the meter, surface, and facility protocol if you want the app to score the reading. Each record retains the cutoff used. Leave the cutoff blank to record a reading without a score.

In **Reports**, filter by facility, ward, and test date and group by location, surface, cleaning type, or date. **Within cutoff %** uses only tests that have a cutoff. Open **Individual readings** to review or edit the numeric values and export them to Excel. The separate **Export Excel** and **Email results** actions use the grouped summary. ATP readings indicate residual organic material. [CDC environmental cleaning monitoring guidance](https://www.cdc.gov/healthcare-associated-infections/hcp/cleaning-global/procedures.html)
