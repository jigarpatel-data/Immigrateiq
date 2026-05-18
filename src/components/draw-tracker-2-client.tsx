
"use client";

import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { marked } from 'marked';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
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
import { ExternalLink, Loader2, Filter, ArrowUp, ChevronsRight, ChevronsLeft, X } from "lucide-react";
import Link from 'next/link';
import type { Draw } from '@/lib/draw-types';
import { getSupabaseDraws, getSupabaseDrawDetails } from '@/lib/supabase-draws';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useIsMobile } from '@/hooks/use-mobile';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DrawRowCard } from '@/components/draw-row-card';
import {
  drawPanelDetailsShowLoader,
  resolveDrawPanelDetailsHtml,
} from '@/lib/draw-details-display';
import { Switch } from '@/components/ui/switch';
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

  const programSelectOptions = ["All", ...programNameOptions];
  const categorySelectOptions = ["All", ...categoryOptions];

  const [draftProgramName, setDraftProgramName] = useState("All");
  const [draftCategory, setDraftCategory] = useState("All");
  const [draftNocOccupation, setDraftNocOccupation] = useState("");
  const [appliedProgramName, setAppliedProgramName] = useState("All");
  const [appliedCategory, setAppliedCategory] = useState("All");
  const [appliedNocOccupation, setAppliedNocOccupation] = useState("");
  const [programCategoryPanelOpen, setProgramCategoryPanelOpen] = useState(false);

  const [selectedDraw, setSelectedDraw] = useState<Draw | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [viewMode, setViewMode] = useState<DrawTrackerViewMode>('card');
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  const restoredUiRef = useRef<DrawTrackerUiFilters | null | undefined>(undefined);
  const mountFilterRefreshDone = useRef(false);

  const persistUi = useCallback(
    (filters: DrawTrackerUiFilters) => {
      writeDrawTrackerUiStash(filters);
    },
    []
  );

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
  const viewportRef = useRef<HTMLDivElement>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setIsPanelOpen(false);
  }, [isMobile]);

  const fetchDraws = useCallback(async (params?: {
    currentOffset?: string;
    isNewQuery?: boolean;
    backgroundRefresh?: boolean;
    filters?: { programName?: string; category?: string; nocOccupation?: string };
  }) => {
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

      const { draws, error: fetchError, offset: newOffset } = await getSupabaseDraws(currentOffset, filters);
      
      if (fetchError) {
        if (!backgroundRefresh) {
          setError('Failed to load data.');
          setHasMore(false);
        }
      } else if (draws) {
        const newDrawsWithId = draws.map(d => ({ ...d.fields, id: d.id }));
        setAllDraws(prev => isNewQuery ? newDrawsWithId : [...prev, ...newDrawsWithId]);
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
  }, [appliedProgramName, appliedCategory, appliedNocOccupation, viewMode]);

  /** Stale-while-revalidate: show cached filtered rows, refresh in background. */
  useEffect(() => {
    if (mountFilterRefreshDone.current) return;
    mountFilterRefreshDone.current = true;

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

  const handleApplyPanelFilters = () => {
    setAppliedProgramName(draftProgramName);
    setAppliedCategory(draftCategory);
    setProgramCategoryPanelOpen(false);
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

  const handleResetFilters = () => {
    setDraftProgramName("All");
    setDraftCategory("All");
    setDraftNocOccupation("");
    setAppliedProgramName("All");
    setAppliedCategory("All");
    setAppliedNocOccupation("");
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

  const activeFilterCount =
    [appliedProgramName, appliedCategory].filter((v) => v && v !== "All").length +
    (appliedNocOccupation.trim().length > 0 ? 1 : 0);
  
  const handleDrawClick = useCallback(async (draw: Draw) => {
    setSelectedDraw(draw);
    if (!isPanelOpen && !isMobile) {
      setIsPanelOpen(true);
    }
    
    if (isMobile) {
      // The Sheet component will handle being displayed
    } else if (!isPanelOpen) {
      setIsPanelOpen(true);
    }

    if (!details[draw.id]) {
      setLoadingDetails(true);
      const result = await getSupabaseDrawDetails(draw.id);
      if (result.details) {
        const dirtyHtml = marked.parse(result.details, { breaks: true }) as string;
        setDetails(prev => ({ ...prev, [draw.id]: dirtyHtml }));
      } else if (result.error) {
        setDetails(prev => ({ ...prev, [draw.id]: 'Failed to load details.' }));
      }
      setLoadingDetails(false);
    }
  }, [details, isPanelOpen, isMobile]);

  const handleLoadMore = useCallback(() => {
    if (hasMore && !loadingMore && !loading) {
        fetchDraws({ currentOffset: offset });
    }
  }, [hasMore, loadingMore, loading, offset, fetchDraws]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    setShowScrollTop(target.scrollTop > 300);

    // Auto-load more content
    const threshold = 100; // pixels from bottom
    if (target.scrollHeight - target.scrollTop - target.clientHeight < threshold) {
      handleLoadMore();
    }
  };
  
  const scrollToTop = () => {
    viewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  const emptyDetailsHtml =
    '<p class="text-muted-foreground">No additional details available.</p>';

  const DrawDetailsContent = () => {
    const showLoader = drawPanelDetailsShowLoader(
      selectedDraw,
      loadingDetails,
      details
    );
    const html = resolveDrawPanelDetailsHtml(
      selectedDraw,
      details,
      emptyDetailsHtml
    );
    return (
      <>
        {showLoader ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div
            className="prose prose-sm dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
      </>
    );
  };

  return (
    <div className="space-y-6">
      <div className={cn("grid grid-cols-1 items-start gap-6 lg:grid-cols-3")}>
          <div className={cn("lg:col-span-2 space-y-6", !isPanelOpen && "lg:col-span-3")}>
              <div className="sticky top-0 z-10 -mt-4 pt-4 bg-background">
                <Card className="shadow-lg">
                  <CardHeader>
                    <div className="space-y-4 pt-2">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-3">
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
                              size="icon"
                              className="relative h-10 w-10 shrink-0"
                              aria-label="Program and category filters"
                            >
                              <Filter className="h-4 w-4" />
                              {(appliedProgramName !== "All" || appliedCategory !== "All") && (
                                <span
                                  className="absolute right-1.5 top-1.5 size-2 rounded-full bg-primary"
                                  aria-hidden
                                />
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
                                <Button type="button" variant="outline" size="sm" onClick={handleResetPanelFilters}>
                                  Reset
                                </Button>
                                <Button type="button" size="sm" onClick={handleApplyPanelFilters}>
                                  Apply
                                </Button>
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>

                        <div className="grid min-w-0 flex-1 gap-2">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            <Input
                              id="dt2-noc"
                              aria-label="NOC or occupation"
                              className="sm:min-w-0 sm:flex-1"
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
                            <Button
                              type="button"
                              variant="secondary"
                              className="sm:w-auto sm:shrink-0"
                              onClick={handleApplyNocSearch}
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        {!isMobile && (
                          <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
                            <Switch
                              id="draw-tracker-table-layout"
                              checked={viewMode === 'table'}
                              onCheckedChange={(checked) => {
                                const mode: DrawTrackerViewMode = checked ? "table" : "card";
                                setViewMode(mode);
                                persistUi({
                                  appliedProgramName,
                                  appliedCategory,
                                  appliedNocOccupation,
                                  viewMode: mode,
                                });
                              }}
                            />
                            <Label
                              htmlFor="draw-tracker-table-layout"
                              className="cursor-pointer text-sm font-medium whitespace-nowrap leading-none"
                            >
                              Table
                            </Label>
                          </div>
                        )}
                      </div>
                      {backgroundRefreshing && (
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                          Updating results…
                        </p>
                      )}
                      {activeFilterCount > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {appliedProgramName !== "All" && (
                            <Badge variant="secondary">Program: {appliedProgramName}</Badge>
                          )}
                          {appliedCategory !== "All" && (
                            <Badge variant="secondary">Category: {appliedCategory}</Badge>
                          )}
                          {appliedNocOccupation.trim().length > 0 && (
                            <Badge variant="secondary">NOC/occupation: {appliedNocOccupation.trim()}</Badge>
                          )}
                          <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
                            Reset all
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardHeader>
                </Card>
              </div>
                <div className="relative">
                    <ScrollArea
                      className="h-[calc(100vh-17rem)]"
                      horizontalScrollbar
                      viewportRef={viewportRef}
                      onScroll={handleScroll}
                    >
                        {loading ? (
                            <div className="flex flex-col items-center justify-center text-center py-16">
                                <Loader2 className="h-12 w-12 animate-spin text-primary mb-4" />
                                <h1 className="text-xl md:text-2xl font-bold tracking-tight">Loading Draws...</h1>
                                <p className="text-muted-foreground">This may take a moment.</p>
                            </div>
                        ) : error ? (
                            <div className="text-center py-16 bg-destructive/10 text-destructive border border-destructive rounded-lg p-4">
                                <X className="mx-auto h-12 w-12 mb-4" />
                                <p className="text-lg font-semibold">Failed to load data</p>
                            </div>
                        ) : allDraws.length === 0 ? (
                                <div className="text-center py-16 text-muted-foreground col-span-full">
                                    <Filter className="mx-auto h-12 w-12 mb-4" />
                                    <p className="text-lg font-semibold">No draws found</p>
                                    <p>Try different filters or scroll to load more.</p>
                                </div>
                        ) : (
                            <>
                            {(viewMode === 'card' || isMobile) ? (
                                <div className="space-y-4 pt-4">
                                    {allDraws.map((draw, rowIndex) => (
                                        <DrawRowCard
                                            key={`draw-row-${rowIndex}-${draw.id}`}
                                            draw={draw}
                                            selected={selectedDraw === draw}
                                            onSelect={() => handleDrawClick(draw)}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <>
                                <Card className="shadow-lg">
                                    <div className="relative">
                                    <Table className="w-full min-w-[56rem] border-separate border-spacing-0">
                                        <TableHeader>
                                            <TableRow className="border-b-0 hover:bg-transparent">
                                                <TableHead className="sticky top-0 z-20 whitespace-nowrap border-b bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Date
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 border-b bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Category
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 border-b bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Province
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 whitespace-nowrap border-b bg-card text-right shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Score
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 whitespace-nowrap border-b bg-card text-right shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Invitations
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 border-b bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  NOC/Occupations/Teer
                                                </TableHead>
                                                <TableHead className="sticky top-0 z-20 border-b bg-card shadow-[0_1px_0_0_hsl(var(--border))]">
                                                  Source
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                        {allDraws.map((draw, rowIndex) => (
                                            <TableRow 
                                                key={`draw-row-${rowIndex}-${draw.id}`} 
                                                onClick={() => handleDrawClick(draw)}
                                                className={cn("cursor-pointer", selectedDraw === draw && 'bg-muted/50')}
                                            >
                                                <TableCell className="whitespace-nowrap">{draw["Draw Date"]}</TableCell>
                                                <TableCell>{draw.Category}</TableCell>
                                                <TableCell>{draw.Province}</TableCell>
                                                <TableCell className="text-right font-semibold whitespace-nowrap">{draw.Score || 'N/A'}</TableCell>
                                                <TableCell className="text-right whitespace-nowrap">{draw["Total Draw Invitations"] || 'N/A'}</TableCell>
                                                <TableCell>{draw["NOC/Other"] || 'N/A'}</TableCell>
                                                <TableCell>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild onClick={(e) => e.stopPropagation()}>
                                                        <Link href={draw.URL} target="_blank" rel="noopener noreferrer">
                                                            <ExternalLink className="h-4 w-4" />
                                                            <span className="sr-only">Source</span>
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                        </TableBody>
                                    </Table>
                                    </div>
                                </Card>
                                </>
                            )}

                            {loadingMore && (
                                <div className="flex justify-center mt-6">
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                </div>
                            )}
                            {!loading && !loadingMore && !hasMore && allDraws.length > 0 && (
                                <div className="text-center text-muted-foreground mt-6">
                                    <p>You've reached the end of the list.</p>
                                </div>
                            )}
                            </>
                        )}
                    </ScrollArea>
                     {showScrollTop && (
                        <Button 
                            onClick={scrollToTop}
                            variant="outline"
                            size="icon"
                            className="absolute bottom-2 right-4 h-10 w-10 rounded-full shadow-lg"
                        >
                            <ArrowUp className="h-5 w-5" />
                            <span className="sr-only">Scroll to top</span>
                        </Button>
                    )}
                </div>
          </div>
          <div className={cn("lg:col-span-1 hidden", isPanelOpen && "lg:block")}>
              {selectedDraw && (
                  <div className="sticky top-0">
                      {isMobile ? (
                          <Sheet open={!!selectedDraw && isMobile} onOpenChange={(isOpen) => { if (!isOpen) setSelectedDraw(null); }}>
                              <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
                                <SheetHeader className="p-6">
                                      <SheetTitle>{selectedDraw?.Category}</SheetTitle>
                                      <SheetDescription>{selectedDraw?.['Draw Date']}</SheetDescription>
                                  </SheetHeader>
                                  <ScrollArea className="flex-1 px-6">
                                      <div className="pb-6">
                                          <DrawDetailsContent />
                                      </div>
                                  </ScrollArea>
                              </SheetContent>
                          </Sheet>
                      ) : (
                          <Card className={cn("flex flex-col h-[calc(100vh-6.5rem)] transition-all shadow-lg", isPanelOpen ? "w-full" : "w-0")}>
                              <CardHeader>
                                  <div className="flex justify-between items-start">
                                      <div className={cn(isPanelOpen ? "opacity-100" : "opacity-0")}>
                                          <CardTitle className="text-base font-bold">{selectedDraw?.Category}</CardTitle>
                                          <CardDescription>{selectedDraw?.['Draw Date']}</CardDescription>
                                      </div>
                                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsPanelOpen(!isPanelOpen)}>
                                          {isPanelOpen ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
                                          <span className="sr-only">Toggle Panel</span>
                                      </Button>
                                  </div>
                              </CardHeader>
                              <CardContent className={cn("flex-1 overflow-hidden p-0", isPanelOpen ? "opacity-100" : "opacity-0")}>
                                  <ScrollArea className="h-full px-6">
                                    <DrawDetailsContent />
                                  </ScrollArea>
                              </CardContent>
                          </Card>
                      )}
                  </div>
              )}
          </div>
      </div>
    </div>
  );
}
