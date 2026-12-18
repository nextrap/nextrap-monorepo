import type { ReactiveController, ReactiveControllerHost } from 'lit';

type AlignmentHost = HTMLElement & ReactiveControllerHost;

interface OwnedMinimum {
  previousValue: string;
  previousPriority: string;
  appliedValue: string;
  appliedPriority: string;
}

interface ObservedSize {
  content: boolean;
  width?: number;
  height?: number;
}

interface HeaderRow {
  offsetParent: Element | null;
  top: number;
  headers: HTMLElement[];
}

// Gleiche Headerhöhen ergänzen den nativen Flex-Flow, ohne Breiten oder Slot-Routing zu verändern.
export class CardHeaderAlignmentController implements ReactiveController {
  private connected = false;
  private frame: number | undefined;
  private resizeObserver?: ResizeObserver;
  private mutationObserver?: MutationObserver;
  private fonts?: FontFaceSet;
  private readonly observed = new Map<Element, ObservedSize>();
  private readonly minima = new Map<HTMLElement, OwnedMinimum>();

  constructor(private readonly host: AlignmentHost) {
    host.addController(this);
  }

  hostConnected(): void {
    this.connected = true;

    // Nur Inhaltsboxen reagieren auf Höhe; unsere eigenen Mindesthöhen lösen keinen neuen Messlauf aus.
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        let changed = false;
        for (const entry of entries) {
          const previous = this.observed.get(entry.target);
          if (!previous) continue;
          const { width, height } = entry.contentRect;
          if (
            previous.width === undefined ||
            Math.abs(width - previous.width) > 0.25 ||
            (previous.content && Math.abs(height - (previous.height ?? height)) > 0.25)
          ) {
            changed = true;
          }
          previous.width = width;
          previous.height = height;
        }
        if (changed) this.schedule();
      });
    }

    // Light-DOM-Änderungen erfassen auch kürzer gewordene Texte unter einer noch gesetzten Mindesthöhe.
    this.mutationObserver = new MutationObserver(this.schedule);
    this.mutationObserver.observe(this.host, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
    for (let ancestor = this.host.parentElement; ancestor; ancestor = ancestor.parentElement) {
      this.mutationObserver.observe(ancestor, {
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden'],
      });
    }
    this.fonts = this.host.ownerDocument.fonts;
    this.fonts?.addEventListener('loadingdone', this.schedule);
    this.fonts?.addEventListener('loadingerror', this.schedule);
    void this.fonts?.ready.then(this.schedule);
    this.schedule();
  }

  hostUpdated(): void {
    this.schedule();
  }

  hostDisconnected(): void {
    this.connected = false;
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
    this.fonts?.removeEventListener('loadingdone', this.schedule);
    this.fonts?.removeEventListener('loadingerror', this.schedule);
    this.observed.clear();
    this.releaseMinima();
  }

  private readonly schedule = (): void => {
    if (!this.connected || this.frame !== undefined) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = undefined;
      if (this.connected) this.align();
    });
  };

  // Observer bleiben bestehen; neu hinzugekommene und entfernte Inhalte werden gezielt abgeglichen.
  private observe(targets: Map<Element, boolean>): void {
    for (const target of this.observed.keys()) {
      if (!targets.has(target)) {
        this.resizeObserver?.unobserve(target);
        this.observed.delete(target);
      }
    }
    for (const [target, content] of targets) {
      const current = this.observed.get(target);
      if (current) {
        current.content = content;
      } else {
        this.observed.set(target, { content });
        this.resizeObserver?.observe(target);
      }
    }
  }

  // Fremde Inline-Änderungen bleiben erhalten; nur der zuletzt selbst geschriebene Wert wird zurückgenommen.
  private releaseMinima(): void {
    for (const [header, minimum] of this.minima) {
      if (
        header.style.getPropertyValue('min-block-size') === minimum.appliedValue &&
        header.style.getPropertyPriority('min-block-size') === minimum.appliedPriority
      ) {
        if (minimum.previousValue) {
          header.style.setProperty('min-block-size', minimum.previousValue, minimum.previousPriority);
        } else {
          header.style.removeProperty('min-block-size');
        }
      }
    }
    this.minima.clear();
  }

  private isVisible(element: HTMLElement): boolean {
    const style = getComputedStyle(element);
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      style.visibility !== 'collapse' &&
      element.getClientRects().length > 0 &&
      element.offsetWidth > 0
    );
  }

  private align(): void {
    const targets = new Map<Element, boolean>([
      [this.host, false],
      [this.host.ownerDocument.documentElement, false],
    ]);
    const active =
      getComputedStyle(this.host).getPropertyValue('--card-header-alignment').trim() === 'rows' &&
      this.host.getAttribute('mode') !== 'mobile' &&
      this.isVisible(this.host);
    const rows: HeaderRow[] = [];

    if (active) {
      // Reihenzugehörigkeit vor dem Zurücksetzen erfassen: spätere Reihen würden sich sonst bereits verschieben.
      for (const child of Array.from(this.host.children)) {
        if (!(child instanceof HTMLElement) || child.localName !== 'nte-card' || child.slot) continue;
        targets.set(child, false);
        const header = child.shadowRoot?.querySelector<HTMLElement>('[part~="header"]');
        const slot = header?.querySelector<HTMLSlotElement>('slot[name="header"]');
        for (const content of slot?.assignedElements({ flatten: true }) ?? []) {
          targets.set(content, true);
        }
        if (!header || !this.isVisible(child) || !this.isVisible(header)) continue;
        const top = child.offsetTop;
        const offsetParent = child.offsetParent;
        let row = rows.find((candidate) =>
          candidate.offsetParent === offsetParent && Math.abs(candidate.top - top) <= 1,
        );
        if (!row) {
          row = { offsetParent, top, headers: [] };
          rows.push(row);
        }
        row.headers.push(header);
      }
    }
    this.observe(targets);
    this.releaseMinima();
    if (!active) return;

    // Erst alle natürlichen Größen lesen, dann alle nötigen Mindesthöhen schreiben.
    const writes: Array<{ header: HTMLElement; size: number }> = [];
    for (const row of rows) {
      if (row.headers.length < 2) continue;
      const measurements = row.headers.map((header) => {
        const style = getComputedStyle(header);
        const vertical = style.writingMode.startsWith('vertical') || style.writingMode.startsWith('sideways');
        const extra = ['padding-block-start', 'padding-block-end', 'border-block-start-width', 'border-block-end-width']
          .reduce((sum, property) => sum + (parseFloat(style.getPropertyValue(property)) || 0), 0);
        const blockSize = parseFloat(style.blockSize);
        const borderBox = Number.isFinite(blockSize)
          ? blockSize + (style.boxSizing === 'border-box' ? 0 : extra)
          : (vertical ? header.offsetWidth : header.offsetHeight);
        return { header, borderBox, extra: style.boxSizing === 'border-box' ? 0 : extra };
      }).filter(({ borderBox }) => borderBox > 0);
      if (measurements.length < 2) continue;
      const maximum = Math.max(...measurements.map(({ borderBox }) => borderBox));
      for (const measurement of measurements) {
        if (maximum - measurement.borderBox > 0.25) {
          writes.push({ header: measurement.header, size: Math.max(0, maximum - measurement.extra) });
        }
      }
    }
    for (const { header, size } of writes) {
      const previousValue = header.style.getPropertyValue('min-block-size');
      const previousPriority = header.style.getPropertyPriority('min-block-size');
      header.style.setProperty('min-block-size', size + 'px');
      this.minima.set(header, {
        previousValue,
        previousPriority,
        appliedValue: header.style.getPropertyValue('min-block-size'),
        appliedPriority: header.style.getPropertyPriority('min-block-size'),
      });
    }
  }
}
