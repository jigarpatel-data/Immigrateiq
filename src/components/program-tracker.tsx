"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Search } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TRACKED_PROGRAMS,
  getProgramCategoryFilterOptions,
  getOccupationsForDisplay,
  programMatchesFilters,
  type TrackedProgram,
} from "@/lib/program-tracker-data";
import { cn } from "@/lib/utils";

function ProgramCard({
  program,
  searchQuery,
}: {
  program: TrackedProgram;
  searchQuery: string;
}) {
  const displayOccupations = useMemo(
    () => getOccupationsForDisplay(program, searchQuery),
    [program, searchQuery]
  );
  const totalOcc = program.occupations.length;
  const showingSubset =
    searchQuery.trim().length > 0 &&
    displayOccupations.length < totalOcc &&
    displayOccupations.length > 0;
  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{program.scopeLabel}</Badge>
          <Badge variant="outline">{program.categoryLabel}</Badge>
        </div>
        <div>
          <CardTitle className="text-xl leading-snug md:text-2xl">{program.name}</CardTitle>
          <CardDescription className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span>Last reviewed: {program.lastReviewedDisplay}</span>
            <span className="text-muted-foreground/80">·</span>
            <Link
              href={program.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              {program.officialUrlLabel}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-8">
        <div>
          <h3 className="mb-3 text-sm font-semibold tracking-tight text-foreground">
            At a glance
          </h3>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            {program.summary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-semibold tracking-tight text-foreground">
            Eligible occupations
          </h3>
          <p className="mb-3 text-sm text-muted-foreground">
            2021 NOC codes and TEER categories for this category-based round.
            {showingSubset && (
              <span className="mt-1 block text-xs text-primary">
                Showing {displayOccupations.length} of {totalOcc} occupations matching your search.
              </span>
            )}
          </p>
          <div className="relative rounded-md border">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[220px]">Occupation</TableHead>
                    <TableHead className="w-[120px] whitespace-nowrap">2021 NOC code</TableHead>
                    <TableHead className="w-[140px] whitespace-nowrap">2021 TEER category</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayOccupations.map((row) => (
                    <TableRow key={row.noc2021}>
                      <TableCell className="font-medium">{row.title}</TableCell>
                      <TableCell className="font-mono text-sm">{row.noc2021}</TableCell>
                      <TableCell>{row.teer}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold tracking-tight text-foreground">
            Full details
          </h3>
          <Accordion type="multiple" className="w-full border-t">
            {program.sections.map((section) => (
              <AccordionItem key={section.id} value={section.id} className="border-b last:border-b-0">
                <AccordionTrigger className="text-left text-sm font-medium hover:no-underline">
                  {section.title}
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                    {section.paragraphs?.map((p) => (
                      <p key={p}>{p}</p>
                    ))}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="list-disc space-y-2 pl-5">
                        {section.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProgramTracker() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  const categoryOptions = useMemo(() => getProgramCategoryFilterOptions(), []);

  const filteredPrograms = useMemo(
    () =>
      TRACKED_PROGRAMS.filter((p) =>
        programMatchesFilters(p, searchQuery, categoryFilter)
      ),
    [searchQuery, categoryFilter]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 || categoryFilter !== "all";

  return (
    <div className={cn("mx-auto max-w-4xl space-y-8")}>
      <div className="space-y-2">
        <h1 className="font-headline text-2xl font-semibold tracking-tight md:text-3xl">
          Program Tracker
        </h1>
        <p className="text-muted-foreground text-base leading-relaxed">
          Summaries of immigration programs with eligible occupations, requirements, and links to
          official sources. Open each section for full detail.
        </p>
      </div>

      <Card className="shadow-md">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Search and filter</CardTitle>
          <CardDescription>
            Filter by program category, or search by NOC code, occupation title, or keywords from
            program names and summaries.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className="relative min-w-0 flex-1 space-y-2">
              <Label htmlFor="program-tracker-search" className="text-xs text-muted-foreground">
                Search (NOC / occupation / program)
              </Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="program-tracker-search"
                  className="pl-9"
                  placeholder="e.g. 41220, teacher, Express Entry…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
            <div className="w-full space-y-2 lg:max-w-sm">
              <Label htmlFor="program-tracker-category" className="text-xs text-muted-foreground">
                Program category
              </Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger id="program-tracker-category" className="w-full">
                  <SelectValue placeholder="All categories" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="all">All categories</SelectItem>
                  {categoryOptions.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-muted-foreground"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                }}
              >
                Clear filters
              </Button>
              <span className="text-xs text-muted-foreground">
                {filteredPrograms.length} program{filteredPrograms.length === 1 ? "" : "s"} found
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-10">
        {filteredPrograms.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No programs match your search and category. Try different keywords, a NOC code, or
              choose &quot;All categories&quot;.
            </CardContent>
          </Card>
        ) : (
          filteredPrograms.map((program) => (
            <ProgramCard key={program.id} program={program} searchQuery={searchQuery} />
          ))
        )}
      </div>

      <Card className="border-dashed bg-muted/30">
        <CardContent className="pt-6 text-sm leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Disclaimer</p>
          <p className="mt-2">
            Information here is for planning only and may be incomplete or out of date. Immigration
            rules change often. Always confirm eligibility, rounds, and instructions on{" "}
            <Link
              href="https://www.canada.ca/en/immigration-refugees-citizenship.html"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              IRCC
            </Link>{" "}
            or the relevant provincial site before making decisions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
