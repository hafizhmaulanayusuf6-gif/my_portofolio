export function useAdminToast() {
  const toasts = useState('admin-toasts', () => []);

  function remove(id) {
    toasts.value = toasts.value.filter((item) => item.id !== id);
  }

  function push(message, tone = 'success', durationMs = 4200) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    toasts.value = [...toasts.value, { id, message, tone }];
    if (import.meta.client && durationMs > 0) {
      window.setTimeout(() => remove(id), durationMs);
    }
    return id;
  }

  return {
    toasts,
    remove,
    success: (message) => push(message, 'success'),
    error: (message) => push(message, 'error', 6200),
    info: (message) => push(message, 'info'),
  };
}
