// Akzeptiert einen reinen Link-Block mit optionalen Markdown-Zeilenumbrüchen.
export function directDownloadLinks(element: Element): HTMLAnchorElement[] {
  const links: HTMLAnchorElement[] = [];

  for (const node of Array.from(element.childNodes)) {
    if (node instanceof HTMLAnchorElement && node.hasAttribute('href')) {
      links.push(node);
    } else if (
      node instanceof HTMLBRElement ||
      node.nodeType === Node.COMMENT_NODE ||
      (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim())
    ) {
      continue;
    } else {
      return [];
    }
  }

  return links;
}

// Markdown-Listen können bei mehrzeiligen Einträgen einen Absatz enthalten.
export function listItemLinks(item: Element): HTMLAnchorElement[] {
  if (item.childElementCount === 1 && item.firstElementChild?.matches('p')) {
    if (Array.from(item.childNodes).some((node) =>
      node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )) return [];
    return directDownloadLinks(item.firstElementChild);
  }

  return directDownloadLinks(item);
}
