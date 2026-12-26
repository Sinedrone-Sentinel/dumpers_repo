import lookup from './lookup.json' with { type: 'json' }
import {
  resolveBlueprintInput as resolveWithLookup,
  type BlueprintLookupData,
  type BlueprintResolveContext,
  type BlueprintResolveResult,
} from '../_shared/blueprintResolver.ts'

const lookupData = lookup as BlueprintLookupData

export function resolveBlueprintInput(
  input: string,
  context: BlueprintResolveContext = {}
): BlueprintResolveResult {
  return resolveWithLookup(input, context, lookupData)
}
