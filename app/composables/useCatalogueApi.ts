/** Compatibility composable. Catalogue API actions live in the Pinia store. */
export function useCatalogueApi() {
  return useCatalogueStore()
}
