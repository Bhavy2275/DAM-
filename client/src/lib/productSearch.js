export function createProductMatcher(query) {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return product => {
        if (!terms.length) return true;
        const searchable = [
            product.productCode, product.layoutCode, product.description, product.brandName,
            product.unit, product.bodyColours, product.reflectorColours, product.colourTemps,
            product.beamAngles, product.cri,
            ...(Array.isArray(product.customAttributes)
                ? product.customAttributes.flatMap(attribute => [attribute?.key, attribute?.value])
                : []),
        ].flat(Infinity).filter(value => value != null).join(' ').toLowerCase();
        return terms.every(term => searchable.includes(term));
    };
}
