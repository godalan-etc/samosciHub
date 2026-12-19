"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { ArchitecturalCursor } from "@/components/ArchitecturalCursor";
import { CommandPalette } from "@/components/CommandPalette";
import { ContactSection } from "@/components/ContactSection";
import {
  CoverSlide,
  IntroOverlay,
  WhoWeAreSlide,
} from "@/components/HeroAboutSection";
import { MembersSection } from "@/components/MembersSection";
import { NAV_ITEMS, Navbar } from "@/components/Navbar";
import { ServicesSection } from "@/components/ServicesSection";
import { Member, ServiceWebsite, SiteConfig } from "@/types/hub";

interface SlideDeckProps {
  config: SiteConfig;
  members: Member[];
  services: ServiceWebsite[];
}

export function SlideDeck({ config, members, services }: SlideDeckProps) {
  const [showIntro, setShowIntro] = useState(false);
  const [introRunKey, setIntroRunKey] = useState(0);
  const [activeSectionId, setActiveSectionId] = useState<string>("top");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [requestedMemberId, setRequestedMemberId] = useState<string | null>(
    null
  );

  // Opening full-screen SAMO SCI 69 Logo zoom & fade animation (once per session unless replayed)
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) {
      setShowIntro(false);
      return;
    }

    if (introRunKey === 0) {
      try {
        if (window.sessionStorage.getItem("samosci_intro_seen") === "1") {
          setShowIntro(false);
          return;
        }
        window.sessionStorage.setItem("samosci_intro_seen", "1");
      } catch {
        // Ignore storage errors in restricted browsing contexts
      }
    }

    setShowIntro(true);
    const timer = window.setTimeout(() => {
      setShowIntro(false);
    }, 2350);

    return () => window.clearTimeout(timer);
  }, [introRunKey]);

  // Scroll progress & exact 64px top-edge section detection via requestAnimationFrame
  useEffect(() => {
    let rafId = 0;
    const PROBE_Y = 66;

    const updateScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
      setScrollProgress(Math.max(0, Math.min(100, pct)));

      let detected = NAV_ITEMS[0].id;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= PROBE_Y) {
          detected = item.id;
        }
      }
      if (docHeight > 0 && scrollTop >= docHeight - 2) {
        detected = NAV_ITEMS[NAV_ITEMS.length - 1].id;
      }
      setActiveSectionId((prev) => (prev === detected ? prev : detected));

      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToSection = useCallback((href: string) => {
    const el = document.querySelector(href);
    if (!el) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    el.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setIntroRunKey((prev) => prev + 1);
  }, []);

  return (
    <div className="min-h-screen w-full bg-[var(--bg-paper)] text-[var(--ink-primary)]">
      <ArchitecturalCursor />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-[var(--accent)] focus:px-4 focus:py-2.5 focus:font-display focus:text-xs focus:font-bold focus:text-[var(--ink-primary)]"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {showIntro && (
        <IntroOverlay runKey={introRunKey} onSkip={() => setShowIntro(false)} />
      )}

      <Navbar
        activeSectionId={activeSectionId}
        scrollProgress={scrollProgress}
        onNavigate={scrollToSection}
        onOpenCommand={() => setCommandOpen(true)}
      />

      <main id="main-content">
        <CoverSlide
          config={config}
          introDone={!showIntro}
          onSelectSection={scrollToSection}
          onReplayIntro={handleReplayIntro}
        />

        <WhoWeAreSlide
          config={config}
          memberCount={members.length}
          serviceCount={services.length}
        />

        <MembersSection
          members={members}
          requestedMemberId={requestedMemberId}
          onRequestedMemberHandled={() => setRequestedMemberId(null)}
        />

        <ServicesSection services={services} />
      </main>

      <ContactSection config={config} />

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        members={members}
        services={services}
        onNavigate={scrollToSection}
        onSelectMember={(memberId) => {
          scrollToSection("#members");
          setRequestedMemberId(memberId);
        }}
      />

      {/* Back-to-Top Architectural Button */}
      <button
        type="button"
        onClick={() => scrollToSection("#top")}
        aria-label="กลับขึ้นด้านบน"
        aria-hidden={scrollProgress <= 18}
        tabIndex={scrollProgress > 18 ? 0 : -1}
        className={`fixed bottom-6 right-5 z-30 flex h-11 w-11 items-center justify-center border border-[var(--ink-primary)] bg-[var(--accent)] text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-[var(--accent)] hover:border-[var(--accent)] active:scale-95 transition-[transform,opacity,background-color,color,border-color] duration-200 ${
          scrollProgress > 18
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 translate-y-3 pointer-events-none"
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </div>
  );
}
