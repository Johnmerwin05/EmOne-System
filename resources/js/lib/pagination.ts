export function buildPagination(currentPage: number, lastPage: number): Array<number | 'ellipsis'> {
    if (lastPage <= 1) {
        return [1];
    }

    const pages = new Set<number>([1, lastPage, currentPage, currentPage - 1, currentPage + 1]);
    const sortedPages = Array.from(pages)
        .filter((page) => page >= 1 && page <= lastPage)
        .sort((left, right) => left - right);

    const items: Array<number | 'ellipsis'> = [];

    sortedPages.forEach((page, index) => {
        const previous = sortedPages[index - 1];

        if (previous && page - previous > 1) {
            items.push('ellipsis');
        }

        items.push(page);
    });

    return items;
}
