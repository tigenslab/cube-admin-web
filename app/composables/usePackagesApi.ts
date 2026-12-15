/** Compatibility composable. Package API actions live in the Pinia store. */
export function usePackagesApi() {
  return usePackagesStore()
}
