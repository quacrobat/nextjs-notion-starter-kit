// lib/collection-fallback.ts

import { getBlockCollectionId } from 'notion-utils'

import type * as types from './types'

// Minimal interface needed by react-notion-x to render a view
interface FallbackCollectionQueryResult {
  blockIds: string[]
  type: string
  total: number
  aggregationResults: any[]
}

/**
 * Patches the recordMap with fallback data from collectionView.page_sort
 * if the full query results are missing.
 *
 * NOTE: This bypasses Notion's filters/sorts/grouping and should ONLY be used
 * as a last resort, as the displayed data will be inaccurate.
 */
export function applyCollectionFallback(
  recordMap: types.ExtendedRecordMap,
  block: types.CollectionViewBlock | types.CollectionViewPageBlock
): void {
  const collectionId = getBlockCollectionId(block, recordMap)
  const viewIds = block.view_ids
  const viewId = viewIds?.[0]

  if (!collectionId || !viewId) return

  // Check if query data is MISSING for the default view
  if (recordMap.collection_query?.[collectionId]?.[viewId]) return

  const collectionView = recordMap.collection_view?.[viewId]?.value

  // Check if we have the fallback data source (page_sort)
  const pageSort = (collectionView as any)?.page_sort as string[] | undefined

  if (collectionView && pageSort && pageSort.length > 0) {
    const fallbackData: FallbackCollectionQueryResult = {
      blockIds: pageSort,
      type: 'query2', // A generic type identifier
      total: pageSort.length,
      aggregationResults: [], // Empty array for interface compliance
    }

    // Safely inject the fallback data into recordMap
    if (!recordMap.collection_query) recordMap.collection_query = {} as any
    if (!recordMap.collection_query[collectionId]) recordMap.collection_query[collectionId] = {} as any
    recordMap.collection_query[collectionId]![viewId] = fallbackData as types.CollectionQueryResult

    console.warn(`[Fallback] Applied collection view fallback for block ${block.id}. Data may be UNSORTED/UNFILTERED.`)
  }
}
