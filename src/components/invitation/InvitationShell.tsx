"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Photo } from "@/lib/invitation/schema";
import type { GuestLabels } from "@/lib/invitation/labels";
import { RsvpDialog, type RsvpConfig } from "./RsvpDialog";
import { HeroSlideshow } from "./HeroSlideshow";

type NavItem = { id: string; title: string };

type ShellContextValue = {
  openRsvp: () => void;
  rsvpOpen: boolean;
  labels: GuestLabels;
};

const ShellContext = createContext<ShellContextValue | null>(null);

export function useInvitationShell(): ShellContextValue {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useInvitationShell must be used inside InvitationShell");
  return value;
}

/** The couple's initials inside a double ring. */
export function MonogramSeal({ initials, size = "md" }: { initials: string; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "h-10 w-10 text-sm", md: "h-16 w-16 text-xl", lg: "h-28 w-28 text-4xl" }[size];
  return (
    <span
      aria-hidden
      className={`font-display relative inline-flex shrink-0 items-center justify-center rounded-full border border-accent text-accent ${dims}`}
    >
      <span className="absolute inset-[3px] rounded-full border border-accent/40" />
      <span className="relative tracking-[0.04em]">{initials}</span>
    </span>
  );
}

export function InvitationShell({
  hostNames,
  initials,
  celebrationLine,
  welcomeMessage,
  slides,
  slideshow,
  nav,
  labels,
  longDate,
  shortDate,
  deadlineText,
  rsvp,
  children,
}: {
  hostNames: string;
  /** Monogram, e.g. "M&I". */
  initials: string;
  /** e.g. "The Birthday of" or the host's own name for the celebration. */
  celebrationLine?: string;
  welcomeMessage?: string;
  /** Cover photos in slideshow order (cover first). */
  slides: Photo[];
  slideshow: boolean;
  nav: NavItem[];
  labels: GuestLabels;
  longDate: string;
  shortDate: string;
  /** Text circling the RSVP seal, e.g. "Kindly reply · by February 20". */
  deadlineText: string;
  rsvp: RsvpConfig;
  children: React.ReactNode;
}) {
  const [activeId, setActiveId] = useState<string>("");
  const [pastCover, setPastCover] = useState(false);
  const [inlineRsvpVisible, setInlineRsvpVisible] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rsvpAvailable, setRsvpAvailable] = useState(rsvp.enabled);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const rsvpRef = useRef<HTMLDialogElement>(null);
  const coverRef = useRef<HTMLElement>(null);
  // Whether every section link fits in the top bar; if not, the menu button replaces them.
  const [linksFit, setLinksFit] = useState(true);
  const barNavRef = useRef<HTMLElement>(null);
  const barLinksRef = useRef<HTMLUListElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // RSVP closes after the deadline (end of day in the event timezone).
  // The server enforces this too; this only hides the buttons.
  useEffect(() => {
    if (!rsvp.enabled || rsvp.closesAtMs === undefined) return;
    const update = () => setRsvpAvailable(Date.now() <= rsvp.closesAtMs!);
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [rsvp.enabled, rsvp.closesAtMs]);

  // Which section is in the middle of the screen (for the bar and the dot rail).
  useEffect(() => {
    const elements = nav.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActiveId(entry.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [nav]);

  useEffect(() => {
    const bar = barNavRef.current;
    const links = barLinksRef.current;
    if (!bar || !links) return;
    const observer = new ResizeObserver(() => {
      if (bar.clientWidth === 0) return; // small screens always use the button
      // Count the button's space (and its gap) as free, so the two states don't flip back and forth.
      const button = menuButtonRef.current?.offsetWidth ?? 0;
      setLinksFit(links.offsetWidth <= bar.clientWidth + (button ? button + 8 : 0));
    });
    observer.observe(bar);
    observer.observe(links);
    return () => observer.disconnect();
  }, []);

  // The top bar appears once the cover has scrolled away.
  useEffect(() => {
    const cover = coverRef.current;
    if (!cover) return;
    const observer = new IntersectionObserver(([entry]) => setPastCover(!entry.isIntersecting), { threshold: 0.08 });
    observer.observe(cover);
    return () => observer.disconnect();
  }, []);

  // The RSVP seal hides while the in-page RSVP button is on screen.
  useEffect(() => {
    const inline = document.getElementById("rsvp-inline");
    if (!inline) return;
    const observer = new IntersectionObserver(([entry]) => setInlineRsvpVisible(entry.isIntersecting));
    observer.observe(inline);
    return () => observer.disconnect();
  }, []);

  const goTo = (id: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    sheetRef.current?.close();
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    target.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  const openRsvp = useCallback(() => {
    sheetRef.current?.close();
    rsvpRef.current?.showModal();
  }, []);

  const context = useMemo(
    () => ({ openRsvp, rsvpOpen: rsvp.enabled && rsvpAvailable, labels }),
    [openRsvp, rsvp.enabled, rsvpAvailable, labels],
  );
  const rsvpVisible = rsvp.enabled && rsvpAvailable;
  // Not on the cover (the scroll hint is there) nor while the in-page button shows.
  const sealShown = rsvpVisible && pastCover && !inlineRsvpVisible && !sheetOpen;

  return (
    <ShellContext.Provider value={context}>
      <div className="inv-root relative">
        {/* ---------------------------------------------------- top bar */}
        <div
          className={`fixed inset-x-0 top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md transition-transform duration-300 ${
            pastCover ? "translate-y-0" : "-translate-y-full"
          }`}
          inert={!pastCover}
        >
          <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
            <a
              href="#cover"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex min-w-0 items-center gap-2.5 lg:max-w-[45%] lg:shrink-0"
              aria-label={labels.backToTop}
            >
              <MonogramSeal initials={initials} size="sm" />
              <span className="font-display hidden truncate text-lg sm:block">{hostNames}</span>
            </a>
            <nav
              ref={barNavRef}
              aria-label={labels.sections}
              className={`hidden min-w-0 flex-1 justify-center overflow-hidden lg:flex ${linksFit ? "" : "invisible"}`}
            >
              <ul ref={barLinksRef} className="flex shrink-0 gap-0.5">
                {nav.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={goTo(item.id)}
                      aria-current={item.id === activeId ? "location" : undefined}
                      className="block rounded-full px-2.5 py-1.5 text-sm whitespace-nowrap text-ink-soft hover:text-ink aria-[current=location]:bg-paper-warm aria-[current=location]:text-ink"
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => {
                  sheetRef.current?.showModal();
                  setSheetOpen(true);
                }}
                aria-haspopup="dialog"
                className={`rounded-full border border-line px-4 py-1.5 text-sm whitespace-nowrap ${linksFit ? "lg:hidden" : ""}`}
              >
                {labels.sectionsShort}
              </button>
              {rsvpVisible ? (
                <button type="button" onClick={openRsvp} className="rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">
                  RSVP
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* ---------------------------------------------------- dot rail (wide screens) */}
        <nav aria-label={labels.sections} className="fixed top-1/2 right-5 z-20 hidden -translate-y-1/2 xl:block">
          <ul className="flex flex-col gap-3">
            {nav.map((item) => (
              <li key={item.id} className="group relative flex justify-end">
                <a
                  href={`#${item.id}`}
                  onClick={goTo(item.id)}
                  aria-current={item.id === activeId ? "location" : undefined}
                  className="block h-2.5 w-2.5 rotate-45 border border-accent bg-transparent transition-colors aria-[current=location]:bg-accent"
                >
                  <span className="sr-only">{item.title}</span>
                </a>
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 right-6 -translate-y-1/2 rounded-full bg-ink px-2.5 py-1 text-xs whitespace-nowrap text-paper opacity-0 transition-opacity group-hover:opacity-100"
                >
                  {item.title}
                </span>
              </li>
            ))}
          </ul>
        </nav>

        {/* ---------------------------------------------------- cover */}
        <header ref={coverRef} id="cover" className="inv-weave flex min-h-svh snap-start items-center px-6 py-10 sm:px-10 lg:py-14">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-20">
            {/* On phones the arch is limited by screen height so the names and date stay on the first screen. */}
            <div className="inv-arch-outline mx-auto w-[min(100%,22rem,calc(38svh*0.8))] lg:w-full lg:max-w-[26rem]">
              <div className="inv-arch relative aspect-[4/5] overflow-hidden bg-paper-warm shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)]">
                <HeroSlideshow
                  photos={slides}
                  enabled={slideshow}
                  labels={{ pause: labels.pauseSlideshow, play: labels.playSlideshow }}
                  controlsClassName="bottom-4 right-4"
                />
              </div>
            </div>

            <div className="text-center lg:text-left">
              {celebrationLine ? (
                <p className="flex items-center justify-center gap-3 text-xs font-medium tracking-[0.3em] text-accent uppercase lg:justify-start">
                  <span aria-hidden className="h-px w-8 bg-accent/60" />
                  {celebrationLine}
                </p>
              ) : null}
              <h1 className="font-display mt-4 text-[2.75rem] leading-[1.02] font-medium text-balance sm:text-6xl lg:mt-5 xl:text-7xl">{hostNames}</h1>
              {welcomeMessage ? (
                <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-ink-soft sm:text-lg lg:mx-0 lg:mt-6">{welcomeMessage}</p>
              ) : null}
              <div className="inv-band mx-auto mt-6 w-40 lg:mx-0 lg:mt-8" aria-hidden />
              <p className="font-display mt-4 text-xl sm:text-2xl lg:mt-6">{longDate}</p>
              <a
                href={nav[0] ? `#${nav[0].id}` : "#"}
                onClick={nav[0] ? goTo(nav[0].id) : undefined}
                className="mt-6 inline-flex flex-col items-center gap-2 text-xs tracking-[0.25em] text-ink-soft uppercase hover:text-ink lg:mt-10 lg:items-start"
              >
                {labels.scrollHint}
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="motion-safe:animate-bounce">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </a>
            </div>
          </div>
        </header>

        {/* ---------------------------------------------------- sections */}
        <main id="nilalaman" className="relative">
          {children}
        </main>

        {/* ---------------------------------------------------- RSVP seal */}
        {rsvpVisible ? (
          <button
            type="button"
            onClick={openRsvp}
            aria-label={`${labels.rsvpCta} (${shortDate})`}
            inert={!sealShown}
            // Phones use the RSVP button in the top bar instead, so nothing covers the content.
            className={`fixed z-20 hidden h-[5.5rem] w-[5.5rem] items-center justify-center sm:flex rounded-full bg-accent text-accent-ink shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)] transition-all duration-300 hover:scale-105 ${
              sealShown ? "scale-100 opacity-100" : "pointer-events-none scale-75 opacity-0"
            }`}
            style={{ right: "max(1.25rem, env(safe-area-inset-right))", bottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
          >
            <svg aria-hidden viewBox="0 0 100 100" className="inv-seal-ring absolute inset-0 h-full w-full">
              <defs>
                <path id="seal-path" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
              </defs>
              {/* Stretched to exactly one turn of the circle (2π × 38 ≈ 238.8). */}
              <text fill="currentColor" fontSize="9" className="uppercase">
                <textPath href="#seal-path" textLength="236" lengthAdjust="spacingAndGlyphs">
                  {deadlineText}
                </textPath>
              </text>
            </svg>
            <span aria-hidden className="absolute inset-[14px] rounded-full border border-current/40" />
            <span aria-hidden className="relative text-sm font-semibold tracking-[0.18em]">
              RSVP
            </span>
          </button>
        ) : null}

        {/* ---------------------------------------------------- sections sheet (phones/tablets) */}
        <dialog
          ref={sheetRef}
          className="inv-sheet"
          aria-label={labels.sections}
          onClose={() => setSheetOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) sheetRef.current?.close();
          }}
        >
          <div className="px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <MonogramSeal initials={initials} size="sm" />
                <p className="font-display text-xl">{hostNames}</p>
              </div>
              <button type="button" onClick={() => sheetRef.current?.close()} className="rounded-full p-2 text-ink-soft" aria-label={labels.closeMenu}>
                <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <nav aria-label={labels.sections} className="mt-4">
              <ol className="grid grid-cols-2 gap-2">
                {nav.map((item, i) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={goTo(item.id)}
                      aria-current={item.id === activeId ? "location" : undefined}
                      className="flex items-baseline gap-2 rounded-xl border border-line px-3 py-3 text-sm aria-[current=location]:border-accent aria-[current=location]:bg-paper-warm"
                    >
                      <span className="font-display text-accent">{String(i + 1).padStart(2, "0")}</span>
                      {item.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            {rsvpVisible ? (
              <button type="button" onClick={openRsvp} className="mt-5 w-full rounded-full bg-accent px-6 py-3 font-medium text-accent-ink">
                {labels.rsvpCta}
              </button>
            ) : null}
          </div>
        </dialog>

        {rsvp.enabled ? <RsvpDialog ref={rsvpRef} config={rsvp} labels={labels} /> : null}
      </div>
    </ShellContext.Provider>
  );
}

/** RSVP trigger usable from server-rendered sections. */
export function RsvpButton({ id }: { id?: string }) {
  const { openRsvp, rsvpOpen, labels } = useInvitationShell();
  if (!rsvpOpen) {
    return (
      <p id={id} className="text-sm text-ink-soft">
        {labels.rsvpClosed}
      </p>
    );
  }
  return (
    <button id={id} type="button" onClick={openRsvp} className="rounded-full bg-accent px-7 py-3 font-medium text-accent-ink hover:opacity-90">
      {labels.rsvpCta}
    </button>
  );
}
