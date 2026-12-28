"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import { marked } from 'marked';
import {
  drawPanelDetailsShowLoader,
  resolveDrawPanelDetailsHtml,
  sanitizeDrawDetailsHtml,
} from "@/lib/draw-details-display";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Filter,
  LayoutGrid,
  Loader2,
  Search,
  Table2,
  X,
} from "lucide-react";
import Link from 'next/link';
import type { Draw } from '@/lib/draw-types';
import { groupDrawsById, type GroupedDraw } from '@/lib/draw-grouping';
import { getSupabaseDraws, getSupabaseDrawDetails } from '@/lib/supabase-draws';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useIsMobile } from '@/hooks/use-mobile';
import { usePrimaryOccupation } from '@/hooks/use-primary-occupation';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DrawRowCard } from '@/components/draw-row-card';
import {
  clearDrawTrackerFilteredStash,
  readDrawTrackerFilteredStash,
  writeDrawTrackerFilteredStash,
} from '@/lib/draw-tracker-filtered-stash';
import { resolveDrawTrackerListState } from '@/lib/draw-tracker-initial-state';
import {
  hasActiveDrawTrackerFilters,
  readDrawTrackerUiStash,
  writeDrawTrackerUiStash,
  type DrawTrackerUiFilters,
  type DrawTrackerViewMode,
} from '@/lib/draw-tracker-ui-stash';

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

const EMPTY_DETAILS_HTML =
  '<p class="text-muted-foreground">No additional details available.</p>';

type DrawTracker2ClientProps = {
  initialDraws: Draw[];
  initialOffset?: string;
  initialError?: string;
  /** Distinct `program_name` from view (server). */
  programNameOptions: string[];
  /** Distinct `category` from view (server). */
  categoryOptions: string[];
};

function uiFiltersFromApplied(
  programName: string,
  category: string,
  noc: string,
  viewMode: DrawTrackerViewMode
): DrawTrackerUiFilters {
  return {
    appliedProgramName: programName,
    appliedCategory: category,
    appliedNocOccupation: noc,
    viewMode,
  };
}

function getDrawRowKey(draw: Draw, globalIndex: number): string {
  return `${draw.id}::${globalIndex}`;
}

function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number
): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis")[] = [1];
  if (currentPage > 3) {
    pages.push("ellipsis");
  }
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (currentPage < totalPages - 2) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}

function DrawDetailsBody({
  draw,
  loadingDetails,
  details,
}: {
  draw: Draw | null;
  loadingDetails: boolean;
  details: Record<string, string>;
}) {
  const showLoader = drawPanelDetailsShowLoader(draw, loadingDetails, details);
  const html = resolveDrawPanelDetailsHtml(draw, details, EMPTY_DETAILS_HTML);

  if (showLoader) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div
      className="prose prose-sm dark:prose-invert max-w-none"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

type PaginationBarProps = {
  startIndex: number;
  endIndex: number;
  totalLoaded: number;
  hasMore: boolean;
  safePage: number;
  totalPages: number;
  pageSize: number;
  loadingMore: boolean;
  onPageSizeChange: (nextSize: number) => void;
  onGoToPage: (page: number) => void;
  onNextPage: () => void;
  className?: string;
};

function PaginationBar({
  startIndex,
  endIndex,
  totalLoaded,
  hasMore,
  safePage,
  totalPages,
  pageSize,
  loadingMore,
  onPageSizeChange,
  onGoToPage,
  onNextPage,
  className,
}: PaginationBarProps) {
  const pageItems = getVisiblePageNumbers(safePage, totalPages);
  const isLastDisabled = (safePage >= totalPages && !hasMore) || loadingMore;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <p className="text-xs text-muted-foreground tabular-nums">
        Showing{" "}
        <span className="font-medium text-foreground">
          {startIndex + 1}–{endIndex}
        </span>{" "}
        of{" "}
        <span className="font-medium text-foreground">
          {totalLoaded.toLocaleString()}
          {hasMore ? "+" : ""}
        </span>{" "}
        draws
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label
            htmlFor="dt-page-size"
            className="text-xs font-normal text-muted-foreground whitespace-nowrap"
          >
            Rows
          </Label>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => onPageSizeChange(Number(value))}
          >
            <SelectTrigger id="dt-page-size" className="h-8 w-[4.5rem] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <nav
          aria-label="Pagination"
          className="flex items-center gap-1"
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={safePage <= 1 || loadingMore}
            onClick={() => onGoToPage(safePage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="hidden sm:flex items-center gap-1">
            {pageItems.map((item, idx) =>
              item === "ellipsis" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 text-xs text-muted-foreground select-none"
                  aria-hidden
                >
                  …
                </span>
              ) : (
                <Button
                  key={item}
                  type="button"
                  variant={item === safePage ? "default" : "outline"}
                  size="sm"
                  className="h-8 min-w-[2rem] px-2 text-xs tabular-nums"
                  onClick={() => onGoToPage(item)}
                  aria-current={item === safePage ? "page" : undefined}
                >
                  {item}
                </Button>
              )
            )}
          </div>

          <span className="px-2 text-xs text-muted-foreground tabular-nums sm:hidden">
            Page {safePage} of {totalPages}
            {hasMore ? "+" : ""}
          </span>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={isLastDisabled}
            onClick={onNextPage}
            aria-label="Next page"
          >
            {loadingMore ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        </nav>
      </div>
    </div>
  );
}

export function DrawTracker2Client({
  initialDraws,
  initialOffset,
  initialError,
  programNameOptions,
  categoryOptions,
}: DrawTracker2ClientProps) {
  const [listSeed] = useState(() =>
    resolveDrawTrackerListState(initialDraws, initialOffset, initialError)
  );
  const [allDraws, setAllDraws] = useState<Draw[]>(listSeed.draws);
  const [loading, setLoading] = useState(() => {
    if (typeof window === "undefined") return false;
    const ui = readDrawTrackerUiStash();
    if (!ui || !hasActiveDrawTrackerFilters(ui)) return false;
    return readDrawTrackerFilteredStash(ui) == null;
  });
  const [backgroundRefreshing, setBackgroundRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(listSeed.error);
  const [offset, setOffset] = useState<string | undefined>(listSeed.offset);
  const [hasMore, setHasMore] = useState(listSeed.hasMore);

  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  const programSelectOptions = ["All", ...programNameOptions];
  const categorySelectOptions = ["All", ...categoryOptions];

  const [draftProgramName, setDraftProgramName] = useState("All");
  const [draftCategory, setDraftCategory] = useState("All");
  const [draftNocOccupation, setDraftNocOccupation] = useState("");
  const [appliedProgramName, setAppliedProgramName] = useState("All");
  const [appliedCategory, setAppliedCategory] = useState("All");
  const [appliedNocOccupation, setAppliedNocOccupation] = useState("");
  const [programCategoryPanelOpen, setProgramCategoryPanelOpen] = useState(false);

  const [selectedDraw, setSelectedDraw] = useState<GroupedDraw | null>(null);
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [viewMode, setViewMode] = useState<DrawTrackerViewMode>('card');

  const restoredUiRef = useRef<DrawTrackerUiFilters | null | undefined>(undefined);
  const mountFilterRefreshDone = useRef(false);

  const persistUi = useCallback((filters: DrawTrackerUiFilters) => {
    writeDrawTrackerUiStash(filters);
  }, []);

  /** Restore filters/view from sessionStorage; laptop default for view when none saved. */
  useLayoutEffect(() => {
    const ui = readDrawTrackerUiStash();
    restoredUiRef.current = ui;

    if (ui) {
      setAppliedProgramName(ui.appliedProgramName);
      setAppliedCategory(ui.appliedCategory);
      setAppliedNocOccupation(ui.appliedNocOccupation);
      setDraftProgramName(ui.appliedProgramName);
      setDraftCategory(ui.appliedCategory);
      setDraftNocOccupation(ui.appliedNocOccupation);
      if (ui.viewMode) {
        setViewMode(ui.viewMode);
      } else {
        const laptop = window.matchMedia("(min-width: 1024px)").matches;
        setViewMode(laptop ? "table" : "card");
      }
    } else {
      const laptop = window.matchMedia("(min-width: 1024px)").matches;
      setViewMode(laptop ? "table" : "card");
    }
  }, []);

  const isMobile = useIsMobile();
  const { primaryOccupation } = usePrimaryOccupation();

  const fetchDraws = useCallback(async (params?: {
    currentOffset?: string;
    isNewQuery?: boolean;
    backgroundRefresh?: boolean;
    filters?: { programName?: string; category?: string; nocOccupation?: string };
  }): Promise<number> => {
    const currentOffset = params?.currentOffset;
    const isNewQuery = params?.isNewQuery ?? false;
    const backgroundRefresh = params?.backgroundRefresh ?? false;
    const isLoadMore = !!currentOffset && !isNewQuery;

    if (isNewQuery && backgroundRefresh) {
      setBackgroundRefreshing(true);
    } else if (isNewQuery) {
      setLoading(true);
      setAllDraws([]);
      setOffset(undefined);
    } else if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    if (!backgroundRefresh) {
      setError(null);
    }

    const programName = params?.filters?.programName ?? appliedProgramName;
    const category = params?.filters?.category ?? appliedCategory;
    const noc =
      params?.filters?.nocOccupation !== undefined
        ? params.filters.nocOccupation.trim()
        : appliedNocOccupation.trim();

    const filters = {
      province: programName,
      category,
      ...(noc.length > 0 ? { nocOccupationSearch: noc } : {}),
    };

    const { draws, error: fetchError, offset: newOffset } = await getSupabaseDraws(
      currentOffset,
      filters
    );

    let addedCount = 0;

    if (fetchError) {
      if (!backgroundRefresh) {
        setError('Failed to load data.');
        setHasMore(false);
      }
    } else if (draws) {
      const newDrawsWithId = draws.map((d) => ({ ...d.fields, id: d.id }));
      addedCount = newDrawsWithId.length;
      setAllDraws((prev) => (isNewQuery ? newDrawsWithId : [...prev, ...newDrawsWithId]));
      setOffset(newOffset);
      setHasMore(!!newOffset);
      setError(null);

      if (isNewQuery && !isLoadMore) {
        const uiSnapshot = uiFiltersFromApplied(programName, category, noc, viewMode);
        if (hasActiveDrawTrackerFilters(uiSnapshot)) {
          writeDrawTrackerFilteredStash(uiSnapshot, {
            draws: newDrawsWithId,
            offset: newOffset,
          });
        } else {
          clearDrawTrackerFilteredStash();
        }
      }
    } else {
      if (!backgroundRefresh) {
        setHasMore(false);
      }
    }

    if (!isLoadMore) {
      setLoading(false);
      setBackgroundRefreshing(false);
    }
    if (isLoadMore) {
      setLoadingMore(false);
    }

    return addedCount;
  }, [appliedProgramName, appliedCategory, appliedNocOccupation, viewMode]);

  /** Stale-while-revalidate: show cached filtered rows, refresh in background; support ?noc= query param. */
  useEffect(() => {
    if (mountFilterRefreshDone.current) return;
    mountFilterRefreshDone.current = true;

    const urlNoc =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("noc")?.trim() ?? ""
        : "";
    if (urlNoc) {
      setDraftProgramName("All");
      setDraftCategory("All");
      setDraftNocOccupation(urlNoc);
      setAppliedProgramName("All");
      setAppliedCategory("All");
      setAppliedNocOccupation(urlNoc);
      persistUi({
        appliedProgramName: "All",
        appliedCategory: "All",
        appliedNocOccupation: urlNoc,
        viewMode,
      });
      void fetchDraws({
        isNewQuery: true,
        filters: {
          programName: "All",
          category: "All",
          nocOccupation: urlNoc,
        },
      });
      return;
    }

    const ui = restoredUiRef.current;
    if (!ui || !hasActiveDrawTrackerFilters(ui)) return;

    const hasCachedRows = readDrawTrackerFilteredStash(ui) != null;
    void fetchDraws({
      isNewQuery: true,
      backgroundRefresh: hasCachedRows,
      filters: {
        programName: ui.appliedProgramName,
        category: ui.appliedCategory,
        nocOccupation: ui.appliedNocOccupation,
      },
    });
    // Mount-only: explicit filters in fetchDraws; avoid re-run when applied state updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groupedDraws = useMemo(() => groupDrawsById(allDraws), [allDraws]);
  const totalLoaded = groupedDraws.length;
  const totalPages = Math.max(1, Math.ceil(totalLoaded / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalLoaded);
  const paginatedDraws = groupedDraws.slice(startIndex, endIndex);

  const scrollToResultsTop = useCallback(() => {
    resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleGoToPage = useCallback(
    (page: number) => {
      const clamped = Math.max(1, Math.min(page, totalPages));
      setCurrentPage(clamped);
      scrollToResultsTop();
    },
    [totalPages, scrollToResultsTop]
  );

  const handleNextPage = useCallback(async () => {
    if (safePage < totalPages) {
      handleGoToPage(safePage + 1);
      return;
    }
    if (hasMore && !loadingMore && !loading) {
      const added = await fetchDraws({ currentOffset: offset });
      if (added > 0) {
        setCurrentPage(totalPages + 1);
        scrollToResultsTop();
      }
    }
  }, [
    safePage,
    totalPages,
    hasMore,
    loadingMore,
    loading,
    offset,
    fetchDraws,
    handleGoToPage,
    scrollToResultsTop,
  ]);

  const handlePageSizeChange = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setCurrentPage(1);
  }, []);

  const handleApplyPanelFilters = () => {
    setAppliedProgramName(draftProgramName);
    setAppliedCategory(draftCategory);
    setProgramCategoryPanelOpen(false);
    setCurrentPage(1);
    persistUi({
      appliedProgramName: draftProgramName,
      appliedCategory: draftCategory,
      appliedNocOccupation,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: draftProgramName,
        category: draftCategory,
      },
    });
  };

  const handleResetPanelFilters = () => {
    setDraftProgramName("All");
    setDraftCategory("All");
    setAppliedProgramName("All");
    setAppliedCategory("All");
    setProgramCategoryPanelOpen(false);
    setCurrentPage(1);
    persistUi({
      appliedProgramName: "All",
      appliedCategory: "All",
      appliedNocOccupation,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: "All",
        category: "All",
        nocOccupation: appliedNocOccupation.trim(),
      },
    });
  };

  const handleApplyNocSearch = () => {
    const noc = draftNocOccupation.trim();
    setAppliedNocOccupation(noc);
    setCurrentPage(1);
    persistUi({
      appliedProgramName,
      appliedCategory,
      appliedNocOccupation: noc,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: appliedProgramName,
        category: appliedCategory,
        nocOccupation: draftNocOccupation,
      },
    });
  };

  const handleClearProgram = () => {
    setDraftProgramName("All");
    setAppliedProgramName("All");
    setCurrentPage(1);
    persistUi({
      appliedProgramName: "All",
      appliedCategory,
      appliedNocOccupation,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: "All",
        category: appliedCategory,
        nocOccupation: appliedNocOccupation,
      },
    });
  };

  const handleClearCategory = () => {
    setDraftCategory("All");
    setAppliedCategory("All");
    setCurrentPage(1);
    persistUi({
      appliedProgramName,
      appliedCategory: "All",
      appliedNocOccupation,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: appliedProgramName,
        category: "All",
        nocOccupation: appliedNocOccupation,
      },
    });
  };

  const handleClearNoc = () => {
    setDraftNocOccupation("");
    setAppliedNocOccupation("");
    setCurrentPage(1);
    persistUi({
      appliedProgramName,
      appliedCategory,
      appliedNocOccupation: "",
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: appliedProgramName,
        category: appliedCategory,
        nocOccupation: "",
      },
    });
  };

  const handleResetFilters = () => {
    setDraftProgramName("All");
    setDraftCategory("All");
    setDraftNocOccupation("");
    setAppliedProgramName("All");
    setAppliedCategory("All");
    setAppliedNocOccupation("");
    setCurrentPage(1);
    persistUi({
      appliedProgramName: "All",
      appliedCategory: "All",
      appliedNocOccupation: "",
      viewMode,
    });
    clearDrawTrackerFilteredStash();
    void fetchDraws({
      isNewQuery: true,
      filters: { programName: "All", category: "All", nocOccupation: "" },
    });
  };

  const handleSetViewMode = (mode: DrawTrackerViewMode) => {
    setViewMode(mode);
    persistUi({
      appliedProgramName,
      appliedCategory,
      appliedNocOccupation,
      viewMode: mode,
    });
  };

  const panelFilterCount = [appliedProgramName, appliedCategory].filter(
    (v) => v && v !== "All"
  ).length;
  const activeFilterCount =
    panelFilterCount + (appliedNocOccupation.trim().length > 0 ? 1 : 0);

  const handleDrawClick = useCallback(
    async (draw: GroupedDraw, rowKey: string) => {
      setSelectedDraw(draw);
      setSelectedRowKey(rowKey);

      if (!details[draw.id]) {
        setLoadingDetails(true);
        const result = await getSupabaseDrawDetails(draw.id);
        if (result.details) {
          const dirtyHtml = marked.parse(result.details, { breaks: true }) as string;
          setDetails((prev) => ({
            ...prev,
            [draw.id]: sanitizeDrawDetailsHtml(dirtyHtml),
          }));
        } else if (result.error) {
          setDetails((prev) => ({ ...prev, [draw.id]: 'Failed to load details.' }));
        }
        setLoadingDetails(false);
      }
    },
    [details]
  );

  const isMyNocActive =
    !!primaryOccupation &&
    appliedNocOccupation.trim() === primaryOccupation.nocCode;

  const handleToggleMyNoc = () => {
    if (!primaryOccupation) return;
    if (isMyNocActive) {
      handleClearNoc();
      return;
    }
    const noc = primaryOccupation.nocCode;
    setDraftNocOccupation(noc);
    setAppliedNocOccupation(noc);
    setCurrentPage(1);
    persistUi({
      appliedProgramName,
      appliedCategory,
      appliedNocOccupation: noc,
      viewMode,
    });
    void fetchDraws({
      isNewQuery: true,
      filters: {
        programName: appliedProgramName,
        category: appliedCategory,
        nocOccupation: noc,
      },
    });
  };

  const showSecondaryRow =
    activeFilterCount > 0 ||
    backgroundRefreshing ||
    totalLoaded > 0 ||
    !!primaryOccupation;

  return (
    <div className="space-y-5">
      <Card className="border shadow-sm">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Popover
              modal={false}
              open={programCategoryPanelOpen}
              onOpenChange={(open) => {
                setProgramCategoryPanelOpen(open);
                if (open) {
                  setDraftProgramName(appliedProgramName);
                  setDraftCategory(appliedCategory);
                }
              }}
            >
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 shrink-0 justify-center gap-2 sm:justify-start"
                  aria-label="Program and category filters"
                >
                  <Filter className="h-4 w-4" />
                  <span>Filters</span>
                  {panelFilterCount > 0 && (
                    <Badge
                      variant="secondary"
                      className="ml-0.5 h-5 min-w-[1.25rem] justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums"
                    >
                      {panelFilterCount}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-4" align="start" sideOffset={8}>
                <div className="space-y-4">
                  <p className="text-sm font-medium leading-none">Program &amp; category</p>
                  <div className="grid gap-2">
                    <Label htmlFor="dt2-program">Program</Label>
                    <Select value={draftProgramName} onValueChange={setDraftProgramName}>
                      <SelectTrigger id="dt2-program">
                        <SelectValue placeholder="Program" />
                      </SelectTrigger>
                      <SelectContent>
                        {programSelectOptions.map((opt) => (
                          <SelectItem key={`p-${opt}`} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="dt2-category">Category</Label>
                    <Select value={draftCategory} onValueChange={setDraftCategory}>
                      <SelectTrigger id="dt2-category">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categorySelectOptions.map((opt) => (
                          <SelectItem key={`c-${opt}`} value={opt}>
                            {opt}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetPanelFilters}
                    >
                      Reset
                    </Button>
                    <Button type="button" size="sm" onClick={handleApplyPanelFilters}>
                      Apply
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="dt2-noc"
                  aria-label="NOC or occupation"
                  className="pl-9 pr-8"
                  placeholder="e.g. 21231 or software engineer"
                  value={draftNocOccupation}
                  onChange={(e) => setDraftNocOccupation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyNocSearch();
                    }
                  }}
                  autoComplete="off"
                />
                {draftNocOccupation.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (appliedNocOccupation.trim().length > 0) {
                        handleClearNoc();
                      } else {
                        setDraftNocOccupation("");
                      }
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                onClick={handleApplyNocSearch}
              >
                Apply
              </Button>
            </div>

            {!isMobile && (
              <div
                className="inline-flex shrink-0 items-center rounded-lg border bg-muted/40 p-0.5"
                role="group"
                aria-label="View mode"
              >
                <Button
                  type="button"
                  variant={viewMode === "table" ? "secondary" : "ghost"}
                  size="sm"
                  className={cn(
                    "h-8 gap-1.5 px-3 text-xs",
                    viewMode === "table" && "bg-background shadow-sm hover:bg-background"
                  )}
                  aria-pressed={viewMode === "table"}
                  onClick={() => handleSetViewMode("table")}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Table
                </Button>
                <Button
                  type="button"
                  variant={viewMode === "card" ? "secondary" : "ghost"}
                  size="sm"
                  className={cn(
                    "h-8 gap-1.5 px-3 text-xs",
                    viewMode === "card" && "bg-background shadow-sm hover:bg-background"
                  )}
                  aria-pressed={viewMode === "card"}
                  onClick={() => handleSetViewMode("card")}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Cards
                </Button>
              </div>
            )}
          </div>

          {showSecondaryRow && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {primaryOccupation && (
                <Button
                  type="button"
                  variant={isMyNocActive ? "default" : "outline"}
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={handleToggleMyNoc}
                >
                  My NOC ({primaryOccupation.nocCode})
                </Button>
              )}
              {appliedProgramName !== "All" && (
                <Badge variant="secondary" className="gap-1 pr-1 font-normal">
                  <span>Program: {appliedProgramName}</span>
                  <button
                    type="button"
                    onClick={handleClearProgram}
                    className="rounded-sm p-0.5 hover:bg-muted-foreground/20"
                    aria-label={`Remove program filter ${appliedProgramName}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {appliedCategory !== "All" && (
                <Badge variant="secondary" className="gap-1 pr-1 font-normal">
                  <span>Category: {appliedCategory}</span>
                  <button
                    type="button"
                    onClick={handleClearCategory}
                    className="rounded-sm p-0.5 hover:bg-muted-foreground/20"
                    aria-label={`Remove category filter ${appliedCategory}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {appliedNocOccupation.trim().length > 0 && (
                <Badge variant="secondary" className="gap-1 pr-1 font-normal">
                  <span>NOC/occupation: {appliedNocOccupation.trim()}</span>
                  <button
                    type="button"
                    onClick={handleClearNoc}
                    className="rounded-sm p-0.5 hover:bg-muted-foreground/20"
                    aria-label={`Remove NOC filter ${appliedNocOccupation.trim()}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {activeFilterCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                  onClick={handleResetFilters}
                >
                  Reset all
                </Button>
              )}

              <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                {backgroundRefreshing && (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                    Updating…
                  </span>
                )}
                {!loading && totalLoaded > 0 && (
                  <span>
                    {hasMore
                      ? `Showing ${startIndex + 1}–${endIndex} of ${totalLoaded.toLocaleString()}+ draws`
                      : `${totalLoaded.toLocaleString()} draw${totalLoaded === 1 ? "" : "s"}`}
                  </span>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div ref={resultsTopRef} className="scroll-mt-20">
        {loading ? (
          <Card className="border shadow-sm">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary" />
              <p className="text-lg font-semibold tracking-tight">Loading Draws…</p>
              <p className="text-sm text-muted-foreground">This may take a moment.</p>
            </CardContent>
          </Card>
        ) : error ? (
          <Card className="border border-destructive/50 bg-destructive/5 shadow-sm">
            <CardContent className="py-16 text-center text-destructive">
              <X className="mx-auto mb-3 h-10 w-10" />
              <p className="text-base font-semibold">Failed to load data</p>
              <p className="mt-1 text-sm opacity-90">{error}</p>
            </CardContent>
          </Card>
        ) : groupedDraws.length === 0 ? (
          <Card className="border shadow-sm">
            <CardContent className="py-16 text-center text-muted-foreground">
              <Filter className="mx-auto mb-3 h-10 w-10 opacity-70" />
              <p className="text-base font-semibold text-foreground">No draws found</p>
              <p className="mt-1 text-sm">
                Try adjusting or resetting your filters.
              </p>
              {activeFilterCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleResetFilters}
                >
                  Reset all filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : viewMode === 'card' || isMobile ? (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {paginatedDraws.map((draw, idx) => {
                const globalIndex = startIndex + idx;
                const rowKey = getDrawRowKey(draw, globalIndex);
                return (
                  <DrawRowCard
                    key={rowKey}
                    draw={draw}
                    selected={selectedRowKey === rowKey}
                    onSelect={() => handleDrawClick(draw, rowKey)}
                  />
                );
              })}
            </div>
            <Card className="mt-4 border p-3 shadow-sm">
              <PaginationBar
                startIndex={startIndex}
                endIndex={endIndex}
                totalLoaded={totalLoaded}
                hasMore={hasMore}
                safePage={safePage}
                totalPages={totalPages}
                pageSize={pageSize}
                loadingMore={loadingMore}
                onPageSizeChange={handlePageSizeChange}
                onGoToPage={handleGoToPage}
                onNextPage={() => void handleNextPage()}
              />
            </Card>
          </>
        ) : (
          <Card className="overflow-hidden border shadow-sm">
            <div className="overflow-x-auto">
              <Table className="w-full min-w-[52rem]">
                <TableHeader className="bg-muted/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[116px] whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Date
                    </TableHead>
                    <TableHead className="min-w-[190px] text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Category
                    </TableHead>
                    <TableHead className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Program / Province
                    </TableHead>
                    <TableHead className="w-[90px] whitespace-nowrap text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Score
                    </TableHead>
                    <TableHead className="w-[110px] whitespace-nowrap text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Invitations
                    </TableHead>
                    <TableHead className="min-w-[220px] max-w-[300px] text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      NOC / Occupations / TEER
                    </TableHead>
                    <TableHead className="w-[64px] whitespace-nowrap text-center text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Source
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedDraws.map((draw, idx) => {
                    const globalIndex = startIndex + idx;
                    const rowKey = getDrawRowKey(draw, globalIndex);
                    const isSelected = selectedRowKey === rowKey;
                    const nocText = draw["NOC/Other"] || "Not specified";

                    return (
                      <TableRow
                        key={rowKey}
                        tabIndex={0}
                        onClick={() => void handleDrawClick(draw, rowKey)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleDrawClick(draw, rowKey);
                          }
                        }}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:outline-none",
                          isSelected && "bg-accent/15 hover:bg-accent/20"
                        )}
                      >
                        <TableCell className="whitespace-nowrap text-xs font-medium tabular-nums text-muted-foreground">
                          {draw["Draw Date"]}
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {draw.Category}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="whitespace-nowrap font-normal">
                            {draw.Province}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "whitespace-nowrap text-right font-semibold tabular-nums",
                            !draw.Score && "font-normal text-muted-foreground"
                          )}
                        >
                          {draw.Score || "—"}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "whitespace-nowrap text-right tabular-nums",
                            !draw["Total Draw Invitations"] && "text-muted-foreground"
                          )}
                        >
                          {draw["Total Draw Invitations"] || "—"}
                        </TableCell>
                        <TableCell>
                          <p
                            className="line-clamp-2 max-w-[300px] text-xs leading-relaxed text-muted-foreground"
                            title={nocText}
                          >
                            {nocText}
                          </p>
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            asChild
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Link
                              href={draw.URL}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="h-4 w-4" />
                              <span className="sr-only">Open source</span>
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <PaginationBar
              startIndex={startIndex}
              endIndex={endIndex}
              totalLoaded={totalLoaded}
              hasMore={hasMore}
              safePage={safePage}
              totalPages={totalPages}
              pageSize={pageSize}
              loadingMore={loadingMore}
              onPageSizeChange={handlePageSizeChange}
              onGoToPage={handleGoToPage}
              onNextPage={() => void handleNextPage()}
              className="border-t bg-muted/20 px-4 py-3"
            />
          </Card>
        )}
      </div>

      <Sheet
        open={Boolean(selectedDraw)}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setSelectedDraw(null);
            setSelectedRowKey(null);
          }
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-lg lg:max-w-xl"
        >
          {selectedDraw && (
            <>
              <SheetHeader className="space-y-3 border-b px-6 py-5 text-left">
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <Badge variant="outline" className="font-normal">
                    {selectedDraw.Province}
                  </Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {selectedDraw["Draw Date"]}
                  </span>
                </div>
                <SheetTitle className="pr-6 text-lg font-semibold leading-snug">
                  {selectedDraw.Category}
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Draw details for {selectedDraw.Category} on {selectedDraw["Draw Date"]}
                </SheetDescription>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg border bg-muted/30 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      Min. Score
                    </p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums text-foreground">
                      {selectedDraw.Score || "N/A"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      Invitations
                    </p>
                    <p className="mt-0.5 text-base font-semibold tabular-nums text-foreground">
                      {selectedDraw["Total Draw Invitations"] || "N/A"}
                    </p>
                  </div>
                </div>

                <div className="rounded-md bg-muted/40 px-3 py-2 text-xs">
                  <p className="font-medium text-foreground">
                    NOC / Occupations / TEER
                    {selectedDraw.matchedNocs.length > 1
                      ? ` (${selectedDraw.matchedNocs.length})`
                      : ""}
                  </p>
                  {selectedDraw.matchedNocs.length > 1 ? (
                    <ul className="mt-1.5 max-h-40 list-disc space-y-1 overflow-y-auto pl-4 leading-relaxed text-muted-foreground">
                      {selectedDraw.matchedNocs.map((noc) => (
                        <li key={noc}>{noc}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      {selectedDraw["NOC/Other"] || "Not specified"}
                    </p>
                  )}
                </div>

                <Button variant="outline" size="sm" className="w-fit" asChild>
                  <Link
                    href={selectedDraw.URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    Official source
                  </Link>
                </Button>
              </SheetHeader>
              <ScrollArea className="flex-1 px-6 py-5">
                <DrawDetailsBody
                  draw={selectedDraw}
                  loadingDetails={loadingDetails}
                  details={details}
                />
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
