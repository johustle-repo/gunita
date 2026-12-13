# Gunita — Project Plan at Claude Implementation Brief

## Product goal

Bumuo ng Filipino-friendly na online platform para makagawa, makapag-publish, at makapag-share ng personalized event invitation pages. Inspirasyon ang maayos na wedding-site experience ng sample na WithJoy, pero sariling pangalan, visual identity, layout, copy, at implementation ang Gunita.

**Pinakamahalagang outcome:** matapos punan ng host ang event details at pindutin ang **I-publish**, awtomatikong mabuo ang isang public invitation URL na puwedeng kopyahin at ipadala sa guests. Dapat mabuksan ang link sa phone kahit walang Gunita account ang bisita.

## Product decisions para sa MVP

- **Target muna:** weddings at intimate celebrations sa Pilipinas.
- **Language:** Filipino-first interface, with English event copy allowed.
- **Business model:** libreng MVP; huwag maglagay ng subscription paywall sa basic invitation, public link, o RSVP.
- **App name:** Gunita. Ang logo concept ay hindi pa aprubado; ituring itong pending brand asset. Huwag ilagay sa production UI hangga't hindi pinipili/inaaprubahan ng may-ari. Panatilihing madaling mapalitan ang logo asset.
- **Guest access:** walang account na kailangan para makita ang public invitation o mag-RSVP.
- **Host access:** email sign-in para makagawa at mamahala ng sariling invitations.
- **Public link format:** `https://<production-domain>/i/<public-id>` (halimbawa: `/i/k7m2x9q4...`). Gumamit ng cryptographically random, URL-safe ID na hindi personal na impormasyon. Huwag gamitin ang pangalan bilang security token. Huwag mag-hard-code ng `gunita.app`; gamitin ang configured production base URL.
- **Link lifecycle:** gumawa ng permanenteng URL kapag nag-create ng invitation. Draft links ay hindi pa public; kapag pinindot ang **I-publish**, maging live kaagad ang eksaktong URL na iyon. Ipakita ang link, **Kopyahin ang link**, at **I-share** controls sa success screen at dashboard. Huwag magpakita ng pekeng success kung nabigo ang publish.
- **Unpublish:** mababago ng host ang published/draft status. Ang dating URL ay magpapakita ng maayos na “Invitation unavailable” page kapag unpublish o archive.
- **Wika ng lokasyon/oras:** tanggapin ang local date/time at timezone; default `Asia/Manila`. I-render ang event date/time nang hindi nagbabago dahil sa browser timezone.

## Visual direction mula sa sample screenshots

Gamitin ang screenshots bilang reference sa hierarchy at browsing experience, hindi bilang eksaktong template na kokopyahin.

- Sa desktop, gumawa ng eleganteng two-panel invitation: isang malaking, halos full-height na hero photo sa kaliwa (mga 60% ng lapad) na may dark gradient sa ibaba at pangalan/intro; sa kanan, puti o warm-neutral na content panel na may sariling vertical scrolling sections.
- Panatilihin sa ibabaw ng hero ang **Menu** control. Buksan ito bilang accessible navigation papunta sa mga seksyon; sa maliit na screen, gawing mobile menu at single-column page.
- Maglagay ng compact sticky/floating RSVP action sa ibabang bahagi ng hero o viewport. Ipakita ang event date at **Kumpirmahin ang pagdalo** button. Dapat hindi nito matakpan ang content sa mobile o keyboard focus.
- Gamitin ang eleganteng serif display font para sa pangalan at section headings, restrained script accent para sa maikling personal headings, at malinaw na sans-serif para sa body. Panatilihing madaling basahin ang script at huwag gamitin ito sa mahahabang talata.
- Gumamit ng maluwag na white space, fine dividers, restrained accent color, at host-selected photo/theme. Iwasan ang sobrang dekorasyon at panatilihin ang contrast/accessibility.
- Hero image, background textures, attire illustrations, map image, and any ornament must be host-provided, original, or properly licensed. Magbigay ng fallback kapag walang uploaded photo.

### Mga seksyon ng public invitation page

Gawing host-configurable at puwedeng i-reorder/hide ang mga section na ito; ang unang template ay maaaring magtakda ng maayos na default order:

1. **Cover / intro:** host names, short welcome line, hero photo.
2. **Date / countdown / RSVP:** event date and venue summary, live countdown hanggang event time (pagkatapos ng event, ipakita ang post-event state, hindi negative “days ago”), RSVP CTA.
3. **Schedule:** isa o higit pang event item na may label, start/end time, description, venue, map/directions, at Add to Calendar (`.ics` download at supported calendar links).
4. **Entourage / wedding party:** optional roles and names, grouped into parents, principal sponsors, attendants, and other configurable roles. Allow add/remove/reorder; huwag ipilit ang wedding-specific section sa ibang event type.
5. **Attire / dress code:** description, optional palette swatches and reference image; accessible text labels para sa bawat kulay.
6. **Before you go / FAQ:** repeatable icon + question/answer items tulad ng RSVP deadline, parking, arrival instructions, venue reminders, guest policy, and contact person.
7. **Map / venue:** address plus directions/map link; avoid exposing precise private address until host chooses to publish it.
8. **Gift note (optional):** editable, fully hideable text. Never require a gift or payment.
9. **Closing / footer:** thank-you note, host names, Gunita attribution, and menu/navigation links.

I-store ang section content sa structured data (halimbawa JSONB with schema validation or normalized section tables), not one arbitrary HTML blob. Keep order, visibility, and section-specific fields editable in the host dashboard.

## MVP features

### 1. Host account at dashboard

- Email sign-up/sign-in at sign-out.
- Dashboard na may invitation cards, event date, draft/published status, at RSVP count.
- Create, edit, preview, publish, unpublish, at archive invitation.
- Bawat host ay makakakita/makakapagbago lamang ng sarili niyang invitations at RSVP data.

### 2. Invitation editor

- Mga field: event type, host/couple names, headline, welcome/message text, event date, start time, timezone, venue name, address, optional map URL, dress code, schedule, contact details, RSVP deadline, at optional photo.
- Repeatable content editors para sa schedule, entourage roles/names, attire palette, FAQ/“Before you go”, at optional gift/thank-you note; host can add, remove, hide, and reorder these sections.
- Pumili mula sa hindi bababa sa 3 original, mobile-friendly templates o color themes.
- Hero photo upload with crop/position controls, image preview, alt text, storage limits, and fallback cover treatment.
- Live preview sa desktop/mobile widths.
- Save draft automatically na may malinaw na “Nagse-save / Na-save / May error” state; huwag mawalan ng edits kapag nag-reload.
- Form validation para sa required fields, valid dates, at safe URL format.
- Accessible labels, keyboard focus, readable contrast, at reduced-motion support.

### 3. Auto-generated public invitation link

- Sa pag-create ng invitation, maglaan agad ng unique random `public_id`; hindi ito nare-regenerate sa normal na edit.
- Sa successful publish, gawing accessible ang page sa `https://<production-domain>/i/<public_id>`.
- Ipakita ang buong URL sa publish confirmation at dashboard.
- **Kopyahin** gamit ang Clipboard API; magpakita ng success toast at fallback selectable URL kapag clipboard permission wala.
- **I-share** gamit ang Web Share API sa mobile; kung unsupported, gamitin ang copy-link fallback.
- Gumawa ng Open Graph title/description/image para maganda ang link preview sa Messenger, Facebook, Viber, at iba pang chat apps.
- Gumamit ng production base URL mula sa environment configuration, hindi hard-coded localhost.
- Gumawa ng 404/unavailable page para sa invalid, draft, archived, o unpublished IDs.
- Huwag mangakong custom domain o sariling domain sa MVP. Ang default production domain ang ginagamit; custom domain ay future feature.

### 4. Public guest page

- Responsive two-panel invitation experience matching the visual direction above; mobile becomes a single scrollable column with accessible section navigation.
- Configurable cover image, event title, personal message, date/time, venue/address, countdown, schedule, entourage, attire, FAQ, optional gift note, map link, RSVP deadline, and RSVP button.
- Sticky/floating RSVP CTA with event date; account for mobile safe areas, small viewports, and screen readers.
- Add-to-calendar `.ics` generation for each relevant event, plus optional Google Calendar link.
- Dapat mabilis mag-load sa mobile at gumana nang maayos sa mabagal na koneksyon.
- Ipakita lamang ang fields na may laman.
- Magbigay ng copy-address / open-map action kung may map URL.
- Walang host-only controls sa public page.

### 5. RSVP at guest management

- RSVP form: guest name, attendance yes/no, party size (may configurable limit), optional email/contact at message/dietary note kung pinili ng host.
- Confirmation state pagkatapos ma-submit; malinaw na error state at retry kapag pumalya.
- Pigilan ang accidental duplicate submission; magtakda ng rate limit at basic abuse protection.
- Dashboard RSVP list/count; host lang ang makakakita ng guest contact details at notes.
- Host ay makakapag-export ng CSV at makakapag-delete ng RSVP entries.
- Ipakita ang RSVP deadline at isara ang form kapag lumipas na ito o kapag pinatay ng host ang RSVP.

### 6. Privacy at safety

- Huwag ilantad ang guest list sa public invitation page o public API.
- Huwag ilagay ang email, private notes, owner IDs, o internal database IDs sa public response.
- I-validate at i-sanitize ang text at links; huwag mag-render ng arbitrary HTML.
- Ilagay sa environment secrets ang database/auth credentials; huwag i-ship ang privileged server key sa browser.
- Gumamit ng authorization rules/Row Level Security para sa bawat host-owned table at least-privilege policies para sa public reads/RSVP writes. Sundin ang official [Supabase Row Level Security guide](https://supabase.com/docs/guides/database/postgres/row-level-security) kung Supabase ang piliing backend.
- Maglagay ng privacy notice at malinaw na retention/deletion behavior.

## Iminungkahing architecture

Gamitin ang sumusunod kung walang umiiral na repository constraints; kung mayroon, panatilihin ang kasalukuyang stack at ipaliwanag ang katumbas na disenyo.

- **Web app:** Next.js + TypeScript, responsive UI, server-rendered public invitation route para sa mabilis na load at social previews.
- **Auth/database/storage:** Supabase Auth + Postgres + Storage. Enable RLS at gumawa ng migration files; gamitin ang server-side privileged key lamang sa server.
- **Hosting:** Vercel production deployment at environment-configured base URL. I-set ang custom domain sa hosting settings kapag mayroon na. Tingnan ang [Vercel deployment docs](https://vercel.com/docs/deployments).
- **IDs:** secure random public ID generated server-side (minimum 128 bits entropy, URL-safe encoding), with unique database constraint and collision retry.
- **Email:** huwag kailanganin sa MVP guest RSVP. Kung magdagdag ng transactional email sa susunod, gumamit ng provider abstraction at verified sender.

### Initial data model

- `profiles`: `id` (auth user FK), `display_name`, timestamps.
- `invitations`: `id` internal UUID, `owner_id`, unique `public_id`, `status` (`draft|published|archived`), event/template fields, hero asset reference, `rsvp_enabled`, `rsvp_deadline`, `party_size_limit`, timezone, timestamps.
- `invitation_sections`: `id`, `invitation_id`, `section_type`, `content` (validated structured JSON or typed fields), `is_visible`, `sort_order`, timestamps. Define typed validation per section type.
- `invitation_schedules`: `id`, `invitation_id`, `label`, `starts_at`, `ends_at`, description, `venue/address/map_url` optional, `sort_order`.
- `invitation_party_members`: `id`, `invitation_id`, group/role, display name, `sort_order`.
- `invitation_faq_items`: `id`, `invitation_id`, question, answer, optional icon, `sort_order`.
- `rsvps`: `id`, `invitation_id`, guest name, attendance, party size, optional contact/message, timestamps; public writes only through validated server action/endpoint; host-only reads/updates/deletes.
- `invitation_assets` or storage metadata: `id`, `invitation_id`, object path, alt text, timestamps.

Add foreign keys, indexes on owner/status/public_id and invitation_id, constraints for valid status/party size, deletion behavior, and RLS/policies in versioned migrations. Keep public invitation fetches restricted to published records and explicitly select only public fields.

## Main user journeys

### Host

1. Sign up or sign in.
2. Click **Gumawa ng invitation**; create draft and generate stable `public_id`.
3. Fill required details and choose a theme; see live preview; autosave.
4. Click **I-publish**; server validates required data and changes status to published.
5. Show the real public URL, copy/share controls, and link preview guidance.
6. Open dashboard to view RSVPs, edit details, unpublish/archive, or export CSV.

### Guest

1. Open shared `/i/<public_id>` URL without signing in.
2. Read event details and open map link.
3. Submit RSVP; receive confirmation. Cannot inspect other guests' responses.

## Delivery phases

### Phase 0 — Repository and product setup

- Inspect existing code, scripts, conventions, and deployment state before changing files.
- Set up app shell, design tokens, responsive typography, lint/typecheck/build scripts, and `.env.example` with names only (no secrets).
- Document local run and deployment steps.

### Phase 1 — Public invitation foundation

- Build original templates and responsive public route.
- Create invitation schema and stable random public IDs.
- Implement published-only data lookup and unavailable states.
- Confirm canonical absolute URL generation from configured production base URL.

### Phase 2 — Host workflow

- Add auth, protected dashboard, editor, live preview, autosave, and publish/unpublish.
- Add publish success screen with copy/share actions and useful failure handling.

### Phase 3 — RSVP

- Add guest RSVP flow, server validation, duplicate/abuse controls, host-only RSVP dashboard, CSV export, and RSVP closing behavior.
- Add RLS/security policies for every table and storage path.

### Phase 4 — Ship readiness

- Add social metadata and invitation preview image strategy.
- Add privacy/terms pages, deletion flow, logging for errors, accessibility/mobile review, and deployment documentation.
- Configure hosting and database using environment variables; include setup instructions for a developer to connect accounts and deploy.

## Definition of done / acceptance criteria

1. A host can create an invitation and the app generates a unique stable public URL automatically.
2. A published invitation opens on a separate device/browser without login and displays current saved event data.
3. Draft, archived, unpublished, and unknown links do not reveal private content.
4. Host can copy the link and gets a visible success or actionable failure message; mobile share falls back to copy.
5. Editing event details updates the same URL after save; the URL does not change on every edit.
6. Guest can submit one valid RSVP and sees confirmation; host can see that response while another host cannot.
7. Guests cannot retrieve RSVP lists/contact data by changing URL or calling the public API.
8. Date/time display is stable in `Asia/Manila`, including for guests with a different device timezone.
9. Core editor, public page, and RSVP are usable at 360px mobile width and with keyboard navigation.
10. Public invitation follows the reference layout direction: hero image/intro and independently browsable detail panel on desktop; mobile single-column layout with menu and RSVP action still usable.
11. Host can add/hide/reorder schedule and optional event sections; public page renders those sections in the saved order and omits hidden/empty sections.
12. Countdown reaches a clear completed-event state; Add to Calendar file contains correct event times and timezone.
13. Include automated checks for ID collision handling, publish visibility, auth/ownership boundaries, RSVP validation, and public-data privacy. Run lint, typecheck, relevant tests, and production build; report actual results, do not claim unrun checks.
14. Provide a README covering setup, migrations, environment variables, local run, and deployment. Never commit real credentials.

## Out of scope for MVP

- Paid subscriptions, ticketing, payment collection, seating charts, registry, multi-event wedding hub, custom user domains, SMS/WhatsApp delivery automation, analytics/ad tracking, and native mobile apps.
- Do not copy WithJoy branding, exact text, artwork, or page composition. Use it only as a reference for the general invitation-site concept.

## Instructions for Claude

Implement this plan in the current repository. The product name is **Gunita**. Start by inspecting the files and reporting the existing framework and constraints, then make the MVP changes in small coherent steps. Preserve existing work. Build the real end-to-end path for account → create/edit → publish → auto-generated public link → guest RSVP → host RSVP view. Prioritize secure ownership and privacy over mock UI. Do not hard-code secrets or production URLs. Keep branding replaceable; do not treat the unapproved logo concept as final. If infrastructure credentials are unavailable, implement the integration and provide exact setup/deployment steps; clearly identify which final deployment actions require the project owner's account. Before finishing, run the project's relevant checks and report their actual results and any remaining launch blockers.

Treat the attached screenshots as product/design references for the two-panel wedding invitation, persistent RSVP action, menu, and rich event sections (schedule, entourage, attire, FAQ, map, optional gift note). Do not copy the couple's photos, names, guest/entourage data, exact prose, logo, or proprietary artwork. Build the same kinds of user-editable capabilities with original design and content.
