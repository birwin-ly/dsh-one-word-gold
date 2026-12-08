/**
 * OneWordGold (一字千金) — one client plugin that carries three surfaces:
 *
 *   1. Find in conversation: a header magnifier and a search panel that scans
 *      the rendered transcript and paints hits with the CSS Custom Highlight API.
 *   2. Account balance at the sidebar account launcher's right edge (¥ first,
 *      two decimals, refreshed on a timer and after a turn settles).
 *   3. Cost: the rail hover bubble's top-right ¥ for that turn, and the newest
 *      completed turn's conversation total.
 *
 * Each part below is the verbatim body of a previously verified single-purpose
 * module, wrapped in its own closure; only the wrapper and apply() are merged.
 */
window.__ModuleLoader__.load({
  id: 'dsh-one-word-gold',
  factory(require) {
    const parts = [];

