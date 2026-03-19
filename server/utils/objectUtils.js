/**
 * Collects all values from properties named "raw" in a nested object or array
 * @param {Object|Array} node - The object or array to traverse
 * @param {Array} [bucket=[]] - The array to collect values into (used for recursion)
 * @returns {Array} - Array containing all collected raw values
 */
function collectRawValues(node, bucket = []) {
  if (!node || typeof node !== 'object') {
    return bucket;
  }

  if (Array.isArray(node)) {
    node.forEach(item => collectRawValues(item, bucket));
  } else {
    // If this object has a "raw" property, capture it
    if (Object.prototype.hasOwnProperty.call(node, 'raw')) {
      bucket.push(node.raw);
    }
    // Traverse nested props
    for (const key of Object.keys(node)) {
      if (key === 'raw') continue;
      const val = node[key];
      if (val && typeof val === 'object') {
        collectRawValues(val, bucket);
      }
    }
  }

  return bucket;
}

export { collectRawValues };
