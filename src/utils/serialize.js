/** Mongo doc -> API shape: _id becomes string id, Dates become ISO. */
export function serialize(doc) {
  if (!doc) return doc;
  const { _id, ...rest } = doc;
  const out = { id: _id?.toString(), ...rest };
  for (const [k, v] of Object.entries(out)) {
    if (v instanceof Date) out[k] = v.toISOString();
    else if (v && typeof v === "object" && v._bsontype === "ObjectId") out[k] = v.toString();
  }
  return out;
}
export const serializeMany = (docs) => docs.map(serialize);
