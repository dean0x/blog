const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
  return (date: Date): string => formatter.format(date);
};

export const dayMonth = format({ month: 'short', day: '2-digit' });
export const fullDate = format({ month: 'short', day: 'numeric', year: 'numeric' });
export const longDate = format({ month: 'long', day: 'numeric', year: 'numeric' });
export const monthYear = format({ month: 'long', year: 'numeric' });
export const monthName = format({ month: 'long' });
export const isoDate = (date: Date): string => date.toISOString().slice(0, 10);
