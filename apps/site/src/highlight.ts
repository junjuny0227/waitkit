// A small highlighter for the snippets on this page: comments, strings, keywords, and tags.
// It builds DOM nodes, so snippet text is never parsed as HTML.

const TOKEN =
  /(\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|function|return|type|interface|true|false|null)\b|(<\/?[A-Za-z][\w.-]*|\/?>)/g;

const CLASSES = ['tok-comment', 'tok-string', 'tok-keyword', 'tok-tag'] as const;

export function renderCode(target: HTMLElement, source: string): void {
  const fragment = document.createDocumentFragment();
  let last = 0;

  for (const match of source.matchAll(TOKEN)) {
    const index = match.index;
    if (index > last) fragment.append(source.slice(last, index));
    const group = match.slice(1).findIndex((part) => part !== undefined);
    const span = document.createElement('span');
    span.className = CLASSES[group] ?? '';
    span.textContent = match[0];
    fragment.append(span);
    last = index + match[0].length;
  }

  if (last < source.length) fragment.append(source.slice(last));
  target.replaceChildren(fragment);
}
