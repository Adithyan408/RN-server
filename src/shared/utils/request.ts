/** Extracts a single string value from an Express 5 route parameter. */
export const getParam = (value: string | string[] | undefined): string | undefined => {
  return Array.isArray(value) ? value[0] : value;
};
