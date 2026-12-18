// A literal ASCII digit run survives JS case conversion and has no LIKE
// metacharacters. Keep the original JS predicate for all other semantics.
function searchCandidates(search, fields) {
    const digits = typeof search === 'string' && search.match(/[0-9]{3,32}/)?.[0];
    if (!digits) return undefined;
    return { OR: fields.map(field => ({ [field]: { contains: digits } })) };
}

module.exports = searchCandidates;
