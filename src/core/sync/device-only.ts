/**
 * Fields that belong to one device and never leave it through sync.
 * `pr` (prayer settings) holds the place, and in GPS mode the device's coordinates, so it is not uploaded:
 * each device keeps its own place and calculation method. Older rows on the server that still contain `pr`
 * are ignored on download and replaced by a row without it on the next upload.
 */
export const DEVICE_ONLY = ['pr'] as const;
type Obj = Record<string, any>;

/** What may be uploaded: the state without device-only fields. */
export function forUpload(s: Obj): Obj {
  const o: Obj = { ...s };
  for (const k of DEVICE_ONLY) delete o[k];
  return o;
}

/** After a merge: device-only fields always come from this device, never from the server. */
export function keepDeviceOnly(merged: Obj, local: Obj): Obj {
  const o: Obj = { ...merged };
  for (const k of DEVICE_ONLY) { if (k in local) o[k] = local[k]; else delete o[k]; }
  return o;
}
