const AD = '٠١٢٣٤٥٦٧٨٩';
/** Western digits → Arabic-Indic digits. */
export const ar = (n: number | string): string => String(n).replace(/\d/g, (d) => AD[+d]!);
/** End-of-ayah marker as printed in the Mushaf: U+06DD followed by the number in Arabic-Indic digits. */
export const mark = (n: number): string => '۝' + ar(n);
