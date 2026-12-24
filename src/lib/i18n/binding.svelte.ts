import { i18n } from '$i18n/i18n';
import { INSTRUMENTS_DATA } from '$core/legacyConfig';
import { capitalize } from '$core/utils/Utilities';

// Reactive counterpart to plain i18n.t/i18n.language - services (e.g. FileService) call those
// directly and don't need reactivity. Components should use t/language from here instead: tick is
// a $state counter bumped whenever the active language or its loaded resources change, so reading
// it first inside a template/$derived/$effect makes Svelte's runes tracking re-run the caller.
class I18nBinding {
  private version = $state(0);

  constructor() {
    const bump = () => {
      this.version++;
    };
    i18n.on('languageChanged', bump);
    i18n.on('loaded', bump);
    // i18next quirk (re-verified against the installed source): addResourceBundle(), which
    // setI18nLanguage's cache-hydration path calls, emits 'added' on the ResourceStore
    // instance (i18n.store), not on the main i18n instance - unlike 'loaded'/'languageChanged',
    // it is never forwarded to i18n.on(...). Only i18n.store.on(...) ever sees it.
    i18n.store.on('added', bump);
  }

  get tick() {
    return this.version;
  }
}

const binding = new I18nBinding();

// Exported as `typeof i18n.t` (rather than re-deriving params/return from it) so callers keep
// full key autocomplete and interpolation typing identical to i18n.t. The internal `any` is a
// narrowly scoped passthrough: `Parameters<typeof i18n.t>` resolves to i18next's last (selector-
// API) overload, which then fails every overload i18n.t is actually called with here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const t = ((key: any, options?: any) => {
  void binding.tick;
  return i18n.t(key, options);
}) as typeof i18n.t;

export function language() {
  void binding.tick;
  return i18n.language;
}

/**
 * Note name type label: the locale's `settings:note_name_types.<type>` entry ('Do Re Mi',
 * 'Keyboard layout', ...) when present, else the value itself — which is English prose to begin
 * with, so an untranslated locale shows what it always showed.
 *
 * ANYTHING ELSE PASSES STRAIGHT THROUGH, and that is what makes this safe to point at every
 * option of a settings <select> (SettingsRow) rather than only at the four note-name-type ones:
 * a number, a pitch name, the VSRG player's 'circles'/'line' — none of them are in the catalog,
 * so each comes back as itself. Note name types are simply the only options translated so far.
 *
 * Keyed by VALUE rather than by which setting is being drawn, because the setting objects the
 * settings pane hands to the row come out of localStorage as they were written (SettingsService
 * replaces the defaults wholesale when the version matches), so a marker added to BaseSettings
 * today would be missing for everyone who already has settings stored.
 */
export function tNoteNameType(type: string | number): string {
  void binding.tick;
  const key = `settings:note_name_types.${type}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  return String(type);
}

/**
 * Instrument display name: the locale's `instruments:<name>` entry when present,
 * else the instrument's own config `displayName` (ADR-0003 — a new instrument
 * folder needs zero locale edits; translators catch up later), else the raw name
 * (unknown/legacy names in song files).
 */
export function tInstrument(name: string): string {
  void binding.tick;
  const key = `instruments:${name}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  return INSTRUMENTS_DATA[name]?.displayName ?? name;
}

/**
 * Instrument group label: the locale's `instruments:groups.<id>` entry when present (games supply
 * it through their i18n overrides), else the capitalized id ("piano" -> "Piano"). Groups only exist
 * where instruments declare `group` metadata; a game without any never calls this.
 */
export function tInstrumentGroup(id: string): string {
  void binding.tick;
  const key = `instruments:groups.${id}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  return capitalize(id);
}

/**
 * Layout label: the locale's `instruments:layouts.<id>` entry when present, else the raw id
 * ("36"). Like tInstrumentGroup, the shipped game supplies the readable text via overrides.
 */
export function tInstrumentLayout(id: string): string {
  void binding.tick;
  const key = `instruments:layouts.${id}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  return id;
}

/**
 * Variant option label (ADR-0017): the locale's `instrument_variants:<instrument>.<option>`
 * entry when present, else the option's own config `label` (the displayName pattern, so a new
 * Variant needs zero locale edits), else the raw option id. Registry ids never hold '.' or ':',
 * which is what makes them safe as key path segments here.
 */
export function tVariant(instrument: string, option: string): string {
  void binding.tick;
  const key = `instrument_variants:${instrument}.${option}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  const variant = Object.values(INSTRUMENTS_DATA[instrument]?.settings ?? {}).find(
    (setting) => setting.kind === 'variant'
  );
  return variant?.options.find((candidate) => candidate.id === option)?.label ?? option;
}

/**
 * Default theme display name: the locale's `theme:default_theme_names.<id>` entry when present,
 * else the theme's own `other.name` (English, so an untranslated locale shows what it always
 * showed). Only the shipped defaults are translated - `editable` themes are user-created or
 * imported, and their names are whatever the user typed, so those pass straight through.
 *
 * Keyed by theme id rather than by name so a user theme that happens to be called "Blue" does
 * not get translated: the shipped ids live in core/theme/defaultThemes.ts, and the unnamed base
 * theme (ThemeSettings, id null) maps to "default".
 */
export function tThemeName(theme: {
  id: string | null;
  editable: boolean;
  other: { name: string };
}): string {
  void binding.tick;
  if (theme.editable) return theme.other.name;
  const id = (theme.id ?? 'default').toLowerCase().replace(/[\s-]+/g, '_');
  const key = `theme:default_theme_names.${id}`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- same narrowly scoped passthrough as `t` above
  if (i18n.exists(key)) return i18n.t(key as any) as string;
  return theme.other.name;
}
