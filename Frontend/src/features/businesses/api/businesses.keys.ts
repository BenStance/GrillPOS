export const businessKeys = {
  all: ['businesses'] as const,
  list: () => [...businessKeys.all, 'list'] as const,
  detail: (id: string) => [...businessKeys.all, id] as const,
  platform: {
    all: () => [...businessKeys.all, 'platform'] as const,
    list: (filters: unknown) => [...businessKeys.all, 'platform', 'list', filters] as const,
  },
};
