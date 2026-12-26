import lookup from './lookup.json' with { type: 'json' }
import {
  resolveBlueprintInput as resolveWithLookup,
  type BlueprintLookupData,
  type BlueprintResolveContext,
  type BlueprintResolveResult,
} from '../_shared/blueprintResolver.ts'

const lookupData = lookup as BlueprintLookupData

/** Awardable blueprints the site can mark. A sync batch may not exceed this. */
export const MAX_SYNC_BLUEPRINTS = Object.keys(lookupData.byInternalName ?? {}).length

export function resolveBlueprintInput(
  input: string,
  context: BlueprintResolveContext = {}
): BlueprintResolveResult {
  return resolveWithLookup(input, context, lookupData)
}

export function blueprintDisplayName(internalName: string): string {
  return lookupData.byInternalName[internalName]?.blueprintName || internalName
}
