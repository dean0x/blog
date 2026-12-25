// Escape "<" so that no text can close the script element.
export const serializeSchema = (schema: object): string => JSON.stringify(schema).replaceAll('<', '\\u003c');
