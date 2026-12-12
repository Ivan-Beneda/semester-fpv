# Semester FPV API

Read-only endpoint. The [Node server](../server.mjs) and the portfolio worker run [the same handler](../web/api.js). All requests use GET. No user ID, transcript, room or weekly schedule is accepted. A successful response may be cached for one hour.

| Request | Purpose |
| --- | --- |
| [GET /api/semester](https://ivan-beneda.vezen.chatgpt.site/api/semester) | Programme codes, original PDFs, credit targets |
| [General proposal](https://ivan-beneda.vezen.chatgpt.site/api/semester?plan=APIN-BcD19&track=games) | A new study plan using an empty selection and an interest track |
| [Final dates as JSON](https://ivan-beneda.vezen.chatgpt.site/api/semester?plan=APIN-MgD19&calendar=final&lang=en) | Key dates and source URLs for the given programme |
| [Final dates as iCalendar](https://ivan-beneda.vezen.chatgpt.site/api/semester?plan=APIN-MgD19&calendar=final&lang=en&format=ics) | Downloadable public deadlines |

## Parameters

- `plan` is one of APIN-BcD19, APIN-BcE23, APIN-MgD19, APIN-MgE26.
- Proposal mode accepts `track` with general, games, data or net. The response includes course codes, assigned terms, ECTS, shortfalls by semester, credits before finals and the total.
- Calendar mode accepts `calendar` with regular, final, august or winter. `lang` can be sk or en and `format` can be json or ics. The dates are inclusive in JSON. The iCalendar representation uses an exclusive end.
- Unknown or duplicate keys and mixed modes are rejected. Invalid input returns HTTP 400. An unknown programme returns HTTP 404. Unsupported methods are rejected.

## Example request

```sh
curl "http://127.0.0.1:4202/api/semester?plan=APIN-BcD19&track=games"
```

The front end calculates personal proposals and class exports locally. It verifies the public calendar response against the bundled dates before downloading it. If the public service cannot be reached, the already loaded page can still generate an equivalent file. A fresh page load requires the application assets.
