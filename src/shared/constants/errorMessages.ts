export const ERROR_MESSAGES = {
  AUTH: {
    UNAUTHORIZED: 'Unauthorized access. Please log in.',
    SESSION_EXPIRED: 'Session expired. Please log in again.',
  },
  ORDER: {
    NOT_FOUND: 'Order not found.',
  },
  SERVER: {
    INTERNAL_ERROR: 'Internal server error. Please try again later.',
  },
} as const;
