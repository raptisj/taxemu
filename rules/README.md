# Annual tax rules

`taxRules.json` is the single source of truth for year-dependent employee and
business calculations. It also contains the year-dependent options used by the
forms.

## Adding a taxation year

1. Copy the entire latest year object in `taxRules.json` and give the copy the
   new year key and matching `year` value.
2. Keep unchanged values duplicated in the new object. This makes each year
   complete and avoids hidden inheritance from an older year.
3. Change only the values and policies introduced for the new year, and add the
   authoritative source links to `sources`.
4. Run `npm test` and `npm run build`.

The year selector includes all entries. Set `estimateFromYear` to an earlier
confirmed year if some annual inputs are provisional. The default remains
the latest year without this flag. Explain
the carried-over inputs and link their sources. The application validates the
rules when they load.

Changing rates, thresholds, credits, insurance amounts, brackets, or existing
policy options only requires editing the JSON. A genuinely new kind of formula
still requires adding an interpreter for that policy kind in
`utils/taxPolicy.js`.

## 2027 estimate: sources and assumptions

| Input | Treatment | Official source |
| --- | --- | --- |
| First €20,000 with three dependent children | The first two brackets are 0% for 2027; the €20,000–€30,000 bracket remains at 20% for exactly three children. The 2026 treatment is unchanged. This covers the employee and personal-business paths. | [Law 5355/2026, Arts. 4 and 53(3)](https://search.et.gr/el/fek/?fekId=808350), [AADE O.3055/2026, pp. 5–6 and 26](https://www.aade.gr/sites/default/files/2026-11/ADA%20O3055.pdf#page=26), [Ministry of Finance income tax tables](https://minfin.gov.gr/forologiki-politiki/forologikos-odigos/forologia-eisodimatos/) |
| Standard personal business income tax prepayment | 50% instead of 55%, starting with assessments **for tax year 2027**, not with assessments merely issued in calendar year 2027. | [Law 5355/2026, Arts. 12 and 53(6)](https://search.et.gr/el/fek/?fekId=808350), [AADE O.3055/2026, pp. 13–14 and 26](https://www.aade.gr/sites/default/files/2026-11/ADA%20O3055.pdf#page=26) |
| Employee unemployment contribution | From 1 April 2027, employee unemployment contributions fall from 1.20% to 0.70%; the general employee total is 13.37% until March and 12.87% from April if other rates stay unchanged. The engineer other-contributions component decreases from 1.65% to 1.15%. Employer rates are unchanged. | [Law 5355/2026, Article 21 (Gazette A 188, p. 8911)](https://aade.gr/sites/default/files/2026-11/%CE%91%CE%A0%CE%9F%CE%A3%CE%A0%CE%91%CE%A3%CE%9C%CE%91%20%CE%A6%CE%95%CE%9A.pdf#page=17) |
| Insurance amounts, categories, and ceiling | 2026 fixed amounts and ceiling are frozen for this estimate; these are not confirmed 2027 amounts. That includes the salaried engineer profile. | [e-EFKA 5/2026 (ceiling)](https://www.e-efka.gov.gr/el/egkyklioi-kai-genika-eggrapha/egkyklios-52026), [6/2026 (non-salaried categories)](https://www.e-efka.gov.gr/el/egkyklioi-kai-genika-eggrapha/egkyklios-62026), [4/2026 (salaried engineer categories)](https://www.e-efka.gov.gr/el/egkyklioi-kai-genika-eggrapha/egkyklios-42026) |
| Minimum wage input used for presumed business income | The existing €920 monthly baseline is carried over as an assumption, not a 2027 announcement. | [e-EFKA salaried-insurance FAQ (2026 baseline)](https://www.e-efka.gov.gr/el/sychnes-eroteseis/asphalisi-eisphores/asphalismenoi/misthotoi-0/genikes-eroteseis) |

The estimate does not expand the calculator to new taxpayer categories or
special-case presumed-income relief. Recheck the carried-over inputs before
removing `estimateFromYear` and changing the default.

For a full-year 2027 employee calculation, three ordinary salary equivalents use the earlier rate and the remaining equivalents use the April rate. Extra salary equivalents (e.g. Easter/Christmas gifts, leave allowance or discretionary bonus) are assumed payable April–December, since the form does not collect dates. The amount is not added twice. This is a full-year estimate, not individual payroll or a determination of the applicable rate for a specific gift. Monthly results represent annual amounts divided by the selected salary equivalents. Existing contribution-cap and earlier-year conventions are retained. The [Ministry of Labour gift guidance](https://ypergasias.gov.gr/ergasiakes-scheseis/syllogikes-ergasiakes-sxeseis/sychnes-erotiseis/epidomata-eorton-dora-pascha-kai-christougennon/) explains the ordinary gift periods.
