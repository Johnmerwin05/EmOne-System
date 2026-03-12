export function normalizeUsernamePart(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

export function generateUsernameSuggestionsFromName(fullName: string): string[] {
    const parts = normalizeUsernamePart(fullName)
        .split(/\s+/)
        .filter(Boolean);

    if (parts.length === 0) {
        return [];
    }

    const [first = '', second = '', ...rest] = parts;
    const last = rest.length > 0 ? rest[rest.length - 1] : second || first;
    const middle = rest[0] || second || '';
    const initials = [first[0], middle[0], last[0]].filter(Boolean).join('');

    const suggestions = [
        first && last ? `${first}.${last}` : '',
        initials && last ? `${initials}${last}` : '',
        middle && last ? `${middle}.${last}` : '',
        first && last ? `${first}${last}` : '',
        first,
    ].filter(Boolean);

    return Array.from(new Set(suggestions)).slice(0, 4);
}

export type UsernameAvailabilityState = 'idle' | 'checking' | 'available' | 'taken';
