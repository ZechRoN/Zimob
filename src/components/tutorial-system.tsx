import { fieldHelp } from "@/lib/tutorial-help";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import {
  tutorialFor,
  shouldAutoStart,
  placeTutorial,
  propertyTutorialSteps,
  type TutorialGuide,
} from "@/lib/tutorials";
import { ZimobBrand } from "@/components/zimob-brand";
import { Button } from "@/components/ui/button";

type Active = { guide: TutorialGuide; index: number; modal?: HTMLElement };
const welcome: TutorialGuide = {
  id: "welcome:v1",
  steps: [
    {
      title: "Bem-vindo(a) ao Zimob!",
      body: "Estamos felizes em ter você aqui! Preparamos um guia rápido para apresentar as principais ferramentas do Zimob e ajudar você a começar com facilidade.",
    },
  ],
};

export function TutorialSystem() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user || !tutorialFor(pathname)) return null;
  return <TutorialSession key={user.id} userId={user.id} path={pathname} />;
}
function TutorialSession({ userId, path }: { userId: string; path: string }) {
  const qc = useQueryClient();
  const [active, setActive] = useState<Active | null>(null);
  const [modal, setModal] = useState<HTMLElement | null>(null);
  const [saveError, setSaveError] = useState(false);
  const seen = useRef(new Set<string>());
  const previousFocus = useRef<HTMLElement | null>(null);
  const route = tutorialFor(path)!;
  const activeRef = useRef(active);
  activeRef.current = active;
  const queue = useRef(Promise.resolve());
  const progress = useQuery({
    queryKey: ["tutorial-progress", userId],
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_tutorial_progress")
        .select("*")
        .eq("user_id", userId);
      if (error) throw error;
      return data;
    },
  });
  const record = (id: string, status: string, step: number) => {
    seen.current.add(id);
    queue.current = queue.current
      .then(async () => {
        const { error } = await supabase
          .from("user_tutorial_progress")
          .upsert(
            { user_id: userId, tutorial_id: id, status, step },
            { onConflict: "user_id,tutorial_id" },
          );
        setSaveError(!!error);
        if (!error) void qc.invalidateQueries({ queryKey: ["tutorial-progress", userId] });
      })
      .catch(() => setSaveError(true));
  };
  const start = (guide: TutorialGuide, modal?: HTMLElement) => {
    if (activeRef.current) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const saved = progress.data?.find((p) => p.tutorial_id === guide.id);
    const initial =
      saved?.status === "in_progress" ? Math.min(saved.step, guide.steps.length - 1) : 0;
    setActive({ guide, index: initial, modal });
    record(guide.id, "in_progress", initial);
  };
  const finish = (status: "completed" | "ignored") => {
    if (!active) return;
    record(active.guide.id, status, active.index);
    if (active.guide.id === welcome.id && status === "ignored") record(route.id, "ignored", 0);
    setActive(null);
    if (previousFocus.current?.isConnected) previousFocus.current.focus();
  };
  useEffect(() => {
    setActive(null);
  }, [path]);
  useEffect(() => {
    if (progress.isPending || progress.isError || active || modal || document.querySelector('[data-subscription-notice][data-state="open"]')) return;
    const status = (id: string) => progress.data?.find((p) => p.tutorial_id === id)?.status;
    const guide =
      shouldAutoStart(status(welcome.id)) && !seen.current.has(welcome.id) ? welcome : route;
    if (!seen.current.has(guide.id) && shouldAutoStart(status(guide.id))) start(guide);
  }, [progress.data, progress.isPending, progress.isError, path, active, modal]);
  useEffect(() => {
    const update = () => {
      const dialogs = Array.from(
        document.querySelectorAll<HTMLElement>('[role="dialog"][data-state="open"]'),
      ).filter((el) => !el.hasAttribute("data-tutorial") && el.getClientRects().length);
      const current = dialogs.at(-1) ?? null;
      if (current?.hasAttribute('data-subscription-notice') && activeRef.current) setActive(null);
      setModal((old) => (old === current ? old : current));
      if (activeRef.current?.modal && !activeRef.current.modal.isConnected) setActive(null);
    };
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
    update();
    return () => observer.disconnect();
  }, []);
  const modalGuide = (): TutorialGuide => {
    const title = modal?.querySelector("h2")?.textContent?.trim() || "Formulário";
    document.querySelectorAll('[data-tour-modal]').forEach(el=>el.removeAttribute('data-tour-modal'));
    modal?.setAttribute("data-tour-modal", "current");
    const base = '[data-tour-modal="current"]';
    if (modal?.querySelector("#property-title"))
      return { id: "modal:" + title.slice(0, 200), steps: propertyTutorialSteps };
    return {
      id: "modal:" + title.slice(0, 200),
      steps: [
        {
          title,
          body: "Conheça os campos deste formulário. As orientações não preenchem nem salvam dados.",
          target: base + " h2",
        },
        ...Array.from(modal?.querySelectorAll<HTMLElement>("label[for]") ?? [])
          .filter(
            (label) =>
              !!document.getElementById(label.getAttribute("for") || "")?.getClientRects().length,
          )
          .slice(0, 15)
          .map((label) => ({
            title: label.textContent?.trim() || "Campo",
            body: fieldHelp(label.textContent || ""),
            target: "#" + CSS.escape(label.getAttribute("for")!),
          })),
        {
          title: "Confira antes de salvar",
          body: "Revise os dados, campos obrigatórios e mensagens de validação. Encerre o guia para continuar o preenchimento.",
          target: base + ' button[type="submit"]',
        },
      ],
    };
  };
  const currentModalId = modal
    ? "modal:" + (modal.querySelector("h2")?.textContent?.trim() || "Formulário").slice(0, 200)
    : null;
  const knownModal =
    !!currentModalId &&
    (seen.current.has(currentModalId) ||
      progress.data?.some((p) => p.tutorial_id === currentModalId));
  const help = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="fixed bottom-4 right-4 z-[60] shadow-md"
      aria-label={modal ? "Conhecer este formulário" : "Ajuda / Rever tutorial"}
      onClick={() => start(modal ? modalGuide() : route, modal ?? undefined)}
    >
      {modal
        ? knownModal
          ? "Rever guia do formulário"
          : "Conhecer este formulário"
        : "Ajuda / Rever tutorial"}
    </Button>
  );
  return (
    <>
      {!active && !modal?.hasAttribute('data-subscription-notice') && createPortal(help, modal ?? document.body)}
      {saveError &&
        !active &&
        createPortal(
          <p
            role="status"
            className="fixed bottom-16 right-4 z-[60] max-w-xs rounded border bg-background p-3 text-xs"
          >
            Não foi possível salvar o progresso. O guia pode ser revisto em Ajuda.
          </p>,
          modal ?? document.body,
        )}
      {active && (
        <GuidedOverlay
          active={active}
          saveError={saveError}
          onClose={() => finish("ignored")}
          onPrevious={() => setActive({ ...active, index: Math.max(0, active.index - 1) })}
          onNext={() => {
            if (active.index === active.guide.steps.length - 1) {
              finish("completed");
            } else {
              record(active.guide.id, "in_progress", active.index + 1);
              setActive({ ...active, index: active.index + 1 });
            }
          }}
        />
      )}
    </>
  );
}
export function GuidedOverlay({
  active,
  onClose,
  onNext,
  onPrevious,
  saveError,
}: {
  active: Active;
  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
  saveError: boolean;
}) {
  const { guide, index, modal } = active;
  const step = guide.steps[index];
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [missing, setMissing] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const panel = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(280);
  useEffect(() => {
    let attempts = 0;
    let stopped = false;
    let scrolled = false;
    setRect(null);
    setMissing(false);
    const locate = () => {
      if (stopped) return;
      const element = step.target
        ? Array.from(document.querySelectorAll<HTMLElement>(step.target)).find(
            (el) => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden",
          )
        : null;
      if (element?.getClientRects().length) {
        if (!scrolled) {
          scrolled = true;
          element.scrollIntoView({
            block: "center",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
        }
        const bounds = element.getBoundingClientRect();
        setRect(
          bounds.bottom > 0 &&
            bounds.top < window.innerHeight &&
            bounds.right > 0 &&
            bounds.left < window.innerWidth
            ? bounds
            : null,
        );
      } else {
        setRect(null);
        if (step.target && attempts > 20) setMissing(true);
      }
      attempts++;
      setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    locate();
    const timer = window.setInterval(locate, 150);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [step, modal]);
  useEffect(() => {
    panel.current?.focus();
    if (!panel.current) return;
    const observer = new ResizeObserver(() => setHeight(panel.current?.offsetHeight ?? 280));
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, [index]);
  const width = Math.min(350, size.w - 24);
  const horizontalRoom = !!rect && (size.w - rect.right >= width + 24 || rect.left >= width + 24);
  const availableHeight =
    rect && !horizontalRoom
      ? Math.max(80, Math.max(rect.top - 24, size.h - rect.bottom - 24))
      : size.h - 24;
  const panelHeight = Math.min(height, availableHeight);
  const pos = placeTutorial(rect, size.w, size.h, width, panelHeight);
  const base = modal?.getBoundingClientRect();
  const dim = {
    position: "absolute" as const,
    background: "rgba(10,20,45,.48)",
    backdropFilter: "blur(4px)",
    WebkitBackdropFilter: "blur(4px)",
  };
  const hole = rect
    ? {
        left: Math.max(0, rect.left - 5),
        top: Math.max(0, rect.top - 5),
        right: Math.min(size.w, rect.right + 5),
        bottom: Math.min(size.h, rect.bottom + 5),
      }
    : null;
  return createPortal(
    <div
      data-tutorial="true"
      style={{
        position: "fixed",
        left: base ? -base.left : 0,
        top: base ? -base.top : 0,
        width: size.w,
        height: size.h,
        zIndex: 10000,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
        if (e.key === "Tab") {
          const buttons = Array.from(
            panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [],
          );
          if (!buttons.length) return;
          const first = buttons[0],
            last = buttons.at(-1)!;
          if (
            e.shiftKey &&
            (document.activeElement === first || document.activeElement === panel.current)
          ) {
            e.preventDefault();
            last.focus();
          } else if (
            !e.shiftKey &&
            (document.activeElement === last || document.activeElement === panel.current)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }}
    >
      {hole ? (
        <>
          <div style={{ ...dim, left: 0, top: 0, width: "100%", height: hole.top }} />
          <div style={{ ...dim, left: 0, top: hole.bottom, width: "100%", bottom: 0 }} />
          <div
            style={{
              ...dim,
              left: 0,
              top: hole.top,
              width: hole.left,
              height: hole.bottom - hole.top,
            }}
          />
          <div
            style={{
              ...dim,
              left: hole.right,
              right: 0,
              top: hole.top,
              height: hole.bottom - hole.top,
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: hole.left,
              top: hole.top,
              width: hole.right - hole.left,
              height: hole.bottom - hole.top,
              border: "2px solid #2563eb",
              borderRadius: 12,
              boxShadow: "0 0 0 3px #fff,0 0 22px #2563eb88",
              pointerEvents: "none",
              transition: "all 150ms ease",
            }}
          />
        </>
      ) : (
        <div style={{ ...dim, inset: 0 }} />
      )}
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        aria-describedby="tutorial-description"
        className="absolute rounded-2xl border bg-white p-5 text-slate-950 shadow-2xl outline-none"
        style={{
          left: pos.left,
          top: pos.top,
          width,
          maxHeight: Math.min(size.h - 24, availableHeight),
          overflowY: "auto",
        }}
      >
        <div className="mb-3 flex items-center justify-between text-xs text-slate-600">
          <span aria-live="polite">
            Etapa {index + 1} de {guide.steps.length}
          </span>
          <button
            type="button"
            aria-label="Fechar tutorial"
            onClick={onClose}
            className="rounded px-2 py-1 text-lg"
          >
            ×
          </button>
        </div>
        {guide.id === welcome.id && <ZimobBrand className="mx-auto mb-4 h-14" />}
        <h2 id="tutorial-title" className="text-lg font-bold">
          {step.title}
        </h2>
        <p id="tutorial-description" className="mt-2 text-sm leading-relaxed">
          {step.body}
        </p>
        {missing && (
          <p role="status" className="mt-2 text-xs text-slate-500">
            Este recurso não está visível nesta tela ou para seu perfil. Você pode avançar
            normalmente.
          </p>
        )}
        {saveError && (
          <p role="status" className="mt-2 text-xs text-red-700">
            Progresso não salvo. Verifique a conexão e use Ajuda para rever.
          </p>
        )}
        <div
          role="progressbar"
          className="mt-4 h-1 w-full overflow-hidden rounded bg-blue-100"
          aria-label="Progresso do tutorial"
          aria-valuenow={index + 1}
          aria-valuemin={0}
          aria-valuemax={guide.steps.length}
        >
          <div
            className="h-full bg-blue-600"
            style={{ width: ((index + 1) / guide.steps.length) * 100 + "%" }}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {guide.id === welcome.id ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Explorar sozinho
              </Button>
              <Button onClick={onNext}>Começar tutorial →</Button>
            </>
          ) : (
            <>
              <Button variant="outline" disabled={!index} onClick={onPrevious}>
                Anterior
              </Button>
              <Button onClick={onNext}>
                {index === guide.steps.length - 1 ? "Começar a explorar" : "Próxima etapa →"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    modal ?? document.body,
  );
}
