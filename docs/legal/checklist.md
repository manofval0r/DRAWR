# Legal and permissions checklist (demo stage)

Not legal advice. These drafts were written from the code; a lawyer should check them before a public launch.

## Fill in before publishing the drafts
- Your name or company, country, contact email, date. Use an address you are happy to make public.

## Worth doing now, even as a demo
- Put the privacy notice and terms on the website and link them from Settings (not built yet).
- Add the SIL Open Font License text next to the fonts.
- Show the Wikipedia / Wikidata credit somewhere in the app.

## Permissions in the Android build
- Camera: used, for QR scanning.
- RECORD_AUDIO, foreground service and media playback are declared in app.json, but nothing records. Remove them at the next APK build and test that music still plays.

## Before the Play Store (not now)
- Developer account, identity verification, 12 testers for 14 days (new personal accounts).
- Data safety form, content rating questionnaire (mention the winner call: nothing staked), target audience.
- Public privacy policy URL, a way to request deletion, report and block for names and packs.
- Decide the package ID (com.deepcut.game) before the first upload; it cannot change after.

## Questions to ask a lawyer or authority
- Do you need to register with the Nigeria Data Protection Commission, or your local authority, at this size?
- Is "Waywarrd" free to use as a name? Search the trademark register where you will launch.
- Any rules on naming real people, films and brands in quiz questions where you launch?
