/**
 * Returns the date string in 'YYYY-MM-DD' format using LOCAL timezone.
 * This prevents the bug where calling .toISOString() on a normalized 
 * date object returns the PREVIOUS day in regions ahead of UTC.
 */
export const getLocalDateString = (date?: Date): string => {
  const d = date || new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
