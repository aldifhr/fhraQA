// FILE: ProjectAppearancePicker.tsx
// Purpose: Popover body for choosing a project's look: a gradient with its initial, an
//          uploaded logo, an emoji, or an icon and color.
// Layer: UI component
// Exports: ProjectAppearancePicker, ProjectGradientSwatches, ProjectLogoUploadButton
// Depends on: projectAppearance (icon set, palette, gradients) and projectEmoji (bundled emoji).

import { useId, useMemo, useState, type KeyboardEvent, type RefObject } from "react";

import { CentralIcon } from "~/lib/central-icons";
import {
  DEFAULT_PROJECT_ICON,
  PROJECT_COLOR_LABEL_KEYS,
  PROJECT_COLORS,
  PROJECT_GRADIENT_LABEL_KEYS,
  PROJECT_GRADIENTS,
  PROJECT_ICON_OPTIONS,
  firstEmoji,
  projectColorValue,
  projectGradientValue,
  type ProjectAppearance,
  type ProjectColor,
} from "~/lib/projectAppearance";
import { matchesKeywordQuery } from "~/lib/keywordQuery";
import { PROJECT_EMOJI_OPTIONS } from "~/lib/projectEmoji";
import { handleRadioGridKeyDown } from "~/lib/radioGridKeyboard";
import { readProjectLogoFile } from "~/lib/projectLogoImage";
import { cn } from "~/lib/utils";
import { ArrowUpCircleIcon, FolderIcon } from "~/lib/icons";
import { ProjectEmojiGlyph } from "./ProjectSidebarIcon";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { toggleVariants } from "./ui/toggle";
import { useTranslation } from "~/i18n";

const PICKER_TABS = ["emoji", "icons", "colors"] as const;
type PickerTab = (typeof PICKER_TABS)[number];

const GRID_COLUMNS = 8;

/** One cell of the icon, emoji, and color grids; selection reads as a soft filled square. */
const CELL_CLASS_NAME =
  "flex aspect-square cursor-pointer items-center justify-center rounded-xl outline-hidden transition-colors hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring/50";
const SELECTED_CELL_CLASS_NAME = "bg-foreground/9 hover:bg-foreground/9";

/** The gradient logo choices, shared by the picker popover and the Create project dialog. */
export function ProjectGradientSwatches({
  value,
  onSelect,
  disabled = false,
  className,
}: {
  value: ProjectAppearance | null;
  onSelect: (appearance: ProjectAppearance) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const selected = value?.kind === "gradient" ? value.gradient : null;
  return (
    <div
      role="radiogroup"
      aria-label={t("workspace:projectLogoColors")}
      onKeyDown={(event) => handleRadioGridKeyDown(event, "[data-project-gradient]")}
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {PROJECT_GRADIENTS.map((gradient, index) => {
        const isSelected = selected === gradient;
        return (
          <button
            key={gradient}
            type="button"
            role="radio"
            data-project-gradient
            aria-checked={isSelected}
            aria-label={t(PROJECT_GRADIENT_LABEL_KEYS[gradient])}
            title={t(PROJECT_GRADIENT_LABEL_KEYS[gradient])}
            disabled={disabled}
            tabIndex={isSelected || (selected === null && index === 0) ? 0 : -1}
            onClick={() => onSelect({ kind: "gradient", gradient })}
            className={cn(
              "size-7 shrink-0 cursor-pointer rounded-lg ring-2 ring-transparent outline-hidden transition-shadow hover:ring-foreground/15 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              isSelected && "ring-foreground/40 hover:ring-foreground/40",
            )}
            style={{ backgroundImage: projectGradientValue(gradient) }}
          />
        );
      })}
    </div>
  );
}

/** Opens the file picker and reports the downscaled image as an appearance. */
export function ProjectLogoUploadButton({
  onUploaded,
  onError,
  disabled = false,
}: {
  onUploaded: (appearance: ProjectAppearance) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const [reading, setReading] = useState(false);
  const isDisabled = disabled || reading;
  return (
    <>
      <input
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="sr-only"
        disabled={isDisabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setReading(true);
          void readProjectLogoFile(file)
            .then((dataUrl) => onUploaded({ kind: "image", dataUrl }))
            .catch((error: unknown) =>
              onError(error instanceof Error ? error.message : String(error)),
            )
            .finally(() => setReading(false));
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={isDisabled}
        onClick={() => document.getElementById(inputId)?.click()}
      >
        <ArrowUpCircleIcon className="size-3.5" />
        {t("workspace:projectLogoUpload")}
      </Button>
    </>
  );
}

export function ProjectAppearancePicker({
  value,
  searchInputRef,
  onChange,
  onEmojiPicked,
}: {
  value: ProjectAppearance | null;
  /** The popover focuses search on open, so typing filters straight away. */
  searchInputRef: RefObject<HTMLInputElement | null>;
  onChange: (next: ProjectAppearance | null) => void;
  /** Called after an emoji is chosen: there is nothing else to pick on that tab. */
  onEmojiPicked: () => void;
}) {
  const { t } = useTranslation();

  const [tab, setTab] = useState<PickerTab>(
    value?.kind === "gradient" || value?.kind === "image"
      ? "colors"
      : value?.kind === "emoji"
        ? "emoji"
        : "icons",
  );
  const [query, setQuery] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  // The palette tints the icon grid as a preview. It only lands on the project once an icon
  // is the choice, so trying a color while an emoji is set does not replace the emoji.
  const [color, setColor] = useState<ProjectColor | null>(
    value?.kind === "icon" ? value.color : null,
  );
  const fieldId = useId();
  const trimmedQuery = query.trim();

  const selectedIcon =
    value?.kind === "emoji" ? null : value?.kind === "icon" ? value.icon : DEFAULT_PROJECT_ICON;
  const selectedEmoji = value?.kind === "emoji" ? value.emoji : null;

  const icons = useMemo(
    () =>
      PROJECT_ICON_OPTIONS.filter((option) =>
        matchesKeywordQuery(
          trimmedQuery,
          t(option.labelKey),
          t(option.keywordsKey),
          option.label,
          option.keywords,
        ),
      ),
    [trimmedQuery, t],
  );
  const emoji = useMemo(() => {
    const matches = PROJECT_EMOJI_OPTIONS.filter(
      (option) =>
        option.emoji === trimmedQuery || matchesKeywordQuery(trimmedQuery, option.keywords),
    ).map((option) => option.emoji);
    // Any emoji typed or pasted into the search is offered too, so the bundled list is a
    // shortcut rather than a limit.
    const typed = firstEmoji(trimmedQuery);
    return typed && !matches.includes(typed) ? [typed, ...matches] : matches;
  }, [trimmedQuery]);

  const selectedIconListed = icons.some((option) => option.name === selectedIcon);
  const selectedEmojiListed = selectedEmoji !== null && emoji.includes(selectedEmoji);

  const selectTab = (next: PickerTab) => {
    setTab(next);
    setQuery("");
  };

  // Tabs follow the WAI-ARIA pattern: one tab stop, arrows move and select, focus stays on
  // the tabs. A click instead jumps to search, since that is where a pointer user goes next.
  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = PICKER_TABS.indexOf(tab);
    const nextIndex =
      event.key === "ArrowLeft"
        ? (index - 1 + PICKER_TABS.length) % PICKER_TABS.length
        : event.key === "ArrowRight"
          ? (index + 1) % PICKER_TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? PICKER_TABS.length - 1
              : null;
    const next = nextIndex === null ? undefined : PICKER_TABS[nextIndex];
    if (!next) return;
    event.preventDefault();
    selectTab(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-picker-tab="${next}"]`)?.focus();
  };

  const pickColor = (next: ProjectColor | null) => {
    setColor(next);
    if (value?.kind !== "emoji") {
      onChange({ kind: "icon", icon: selectedIcon ?? DEFAULT_PROJECT_ICON, color: next });
    }
  };

  const tintStyle = color ? { color: projectColorValue(color) } : undefined;

  return (
    <div className="flex w-full flex-col gap-3">
      <div
        role="tablist"
        aria-label={t("workspace:projectIconType")}
        onKeyDown={handleTabKeyDown}
        className="flex gap-1"
      >
        {PICKER_TABS.map((option) => {
          const active = tab === option;
          return (
            <button
              key={option}
              type="button"
              role="tab"
              id={`${fieldId}-${option}-tab`}
              aria-selected={active}
              aria-controls={`${fieldId}-panel`}
              data-picker-tab={option}
              data-pressed={active ? "" : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => {
                selectTab(option);
                searchInputRef.current?.focus();
              }}
              className={cn(
                toggleVariants({ size: "sm" }),
                "rounded-full px-3 font-normal",
                !active && "text-muted-foreground hover:text-foreground",
              )}
            >
              {option === "emoji"
                ? t("workspace:emoji")
                : option === "icons"
                  ? t("workspace:icons")
                  : t("workspace:colors")}
            </button>
          );
        })}
      </div>

      <div
        id={`${fieldId}-panel`}
        role="tabpanel"
        aria-labelledby={`${fieldId}-${tab}-tab`}
        className="flex flex-col gap-3"
      >
        {tab === "colors" ? null : (
          <Input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === "emoji" ? t("workspace:searchEmoji") : t("workspace:searchIcons")}
            aria-label={tab === "emoji" ? t("workspace:searchEmoji") : t("workspace:searchIcons")}
          />
        )}

        {tab === "icons" ? (
          <div
            role="radiogroup"
            aria-label={t("workspace:color")}
            onKeyDown={(event) => handleRadioGridKeyDown(event, "[data-project-color]")}
            className="grid grid-cols-8 gap-1"
          >
            {([null, ...PROJECT_COLORS] as const).map((option) => {
              const selected = color === option;
              return (
                <button
                  key={option ?? "default"}
                  type="button"
                  role="radio"
                  data-project-color
                  aria-checked={selected}
                  aria-label={
                    option ? t(PROJECT_COLOR_LABEL_KEYS[option]) : t("workspace:defaultColor")
                  }
                  tabIndex={selected ? 0 : -1}
                  onClick={() => pickColor(option)}
                  className={cn(
                    CELL_CLASS_NAME,
                    "rounded-full",
                    selected && SELECTED_CELL_CLASS_NAME,
                  )}
                >
                  <span
                    aria-hidden
                    className="size-5 rounded-full bg-muted-foreground/70"
                    style={option ? { backgroundColor: projectColorValue(option) } : undefined}
                  />
                </button>
              );
            })}
          </div>
        ) : null}

        {tab === "colors" ? (
          <div className="flex flex-col gap-2.5">
            <ProjectGradientSwatches value={value} onSelect={onChange} />
            <div className="flex flex-wrap items-center gap-2">
              <ProjectLogoUploadButton onUploaded={onChange} onError={setUploadError} />
              <p className="min-w-0 text-ui-xs text-muted-foreground">
                {t("workspace:projectLogoUploadHint")}
              </p>
            </div>
            {uploadError ? (
              <p role="alert" className="text-ui-xs text-destructive">
                {uploadError}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* About four rows, with the next one peeking so the scroll is discoverable. Short
            enough that the popover fits below the field instead of covering it. */}
        {tab === "colors" ? null : (
          <div className="-mx-1 max-h-44 overflow-y-auto px-1 pb-0.5">
            {tab === "icons" ? (
              icons.length > 0 ? (
                <div
                  role="radiogroup"
                  aria-label={t("workspace:icon")}
                  onKeyDown={(event) =>
                    handleRadioGridKeyDown(event, "[data-project-icon]", { columns: GRID_COLUMNS })
                  }
                  className="grid grid-cols-8 gap-1"
                >
                  {icons.map((option, index) => {
                    const selected = selectedIcon === option.name;
                    return (
                      <button
                        key={option.name}
                        type="button"
                        role="radio"
                        data-project-icon
                        aria-checked={selected}
                        aria-label={t(option.labelKey)}
                        title={t(option.labelKey)}
                        // Roving tabindex: the grid is one tab stop, entered at the selection.
                        tabIndex={selected || (!selectedIconListed && index === 0) ? 0 : -1}
                        onClick={() => onChange({ kind: "icon", icon: option.name, color })}
                        className={cn(
                          CELL_CLASS_NAME,
                          "text-muted-foreground",
                          selected && SELECTED_CELL_CLASS_NAME,
                        )}
                      >
                        {option.name === DEFAULT_PROJECT_ICON ? (
                          <FolderIcon className="size-5" style={tintStyle} />
                        ) : (
                          <CentralIcon name={option.name} className="size-5" style={tintStyle} />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-6 text-center text-ui-sm text-muted-foreground">
                  {t("workspace:noIconsMatch")}
                  {trimmedQuery}”.
                </p>
              )
            ) : emoji.length > 0 ? (
              <div
                role="radiogroup"
                aria-label={t("workspace:emoji")}
                onKeyDown={(event) =>
                  // Arrows only move focus here: choosing an emoji closes the picker, so it
                  // waits for Enter, Space, or a click.
                  handleRadioGridKeyDown(event, "[data-project-emoji]", {
                    columns: GRID_COLUMNS,
                    selectOnMove: false,
                  })
                }
                className="grid grid-cols-8 gap-1"
              >
                {emoji.map((option, index) => {
                  const selected = selectedEmoji === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      data-project-emoji
                      aria-checked={selected}
                      aria-label={option}
                      tabIndex={selected || (!selectedEmojiListed && index === 0) ? 0 : -1}
                      onClick={() => {
                        onChange({ kind: "emoji", emoji: option });
                        onEmojiPicked();
                      }}
                      className={cn(CELL_CLASS_NAME, selected && SELECTED_CELL_CLASS_NAME)}
                    >
                      <ProjectEmojiGlyph emoji={option} className="size-6" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-6 text-center text-ui-sm text-muted-foreground">
                {t("workspace:noEmojiMatchPasteAnyEmojiToUseIt")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
