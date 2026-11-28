export function useUnsavedGuard(isDirty) {
  function onBeforeUnload(event) {
    if (!isDirty.value) return;
    event.preventDefault();
    event.returnValue = '';
  }

  onMounted(() => {
    window.addEventListener('beforeunload', onBeforeUnload);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', onBeforeUnload);
  });

  onBeforeRouteLeave(() => {
    if (!isDirty.value) return true;
    if (import.meta.client) {
      return window.confirm('You have unsaved changes. Leave this page without saving?');
    }
    return true;
  });
}
