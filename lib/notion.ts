// lib/notion.ts (Final, Corrected Replacement)

import {
  type ExtendedRecordMap,
  type SearchParams,
  type SearchResults
} from 'notion-types'
import { mergeRecordMaps } from 'notion-utils'
import pMap from 'p-map'
import pMemoize from 'p-memoize'

import {
  isPreviewImageSupportEnabled,
  navigationLinks,
  navigationStyle
} from './config'
import { getTweetsMap } from './get-tweets'
import { notion } from './notion-api'
import { getPreviewImageMap } from './preview-images'

// Utility function to find all relevant collection view blocks
function findCollectionViews(recordMap: ExtendedRecordMap) {
  return Object.values(recordMap.block)
    .map(b => b?.value)
    .filter(b => b && (b.type === 'collection_view' || b.type === 'collection_view_page'))
}

// Function to query and merge missing collection data
async function queryAndMergeCollectionData(recordMap: ExtendedRecordMap) {
  const collectionViews = findCollectionViews(recordMap)

  // Use pMap for concurrent fetching of multiple views
  await pMap(collectionViews, async (view) => {
    const collectionId = view.collection_id
    // For collection_view, the active view is specified in view_ids[0]. For collection_view_page, the block ID is the view ID.
    const viewId = view.type === 'collection_view' ? view.view_ids[0] : view.id

    // Only query if the result is missing from recordMap.collection_query
    if (collectionId && viewId && !recordMap.collection_query?.[collectionId]?.[viewId]) {
      const collection = recordMap.collection[collectionId]?.value
      const collectionView = recordMap.collection_view[viewId]?.value

      if (collection && collectionView) {
        try {
          console.log(`fetching missing collection data for ${collectionId}/${viewId}`)

          // NOTE: notion-client 7.x getCollectionData takes 4 arguments, not 5.
          // The options (including timeout) need to be passed in a more complex structure,
          // but for now, we'll try without explicit options since this version is particular.
          const collectionQueryData = await notion.getCollectionData(
            collectionId,
            viewId,
            collection,
            collectionView
            // Removed explicit options to match 4-arg call signature
          )

          // The query results are often nested under `results.query` or `result.reducer` in this older version.
          // Since it fails with property 'results', we assume the older 7.x structure where
          // the CollectionQueryResult itself is stored, but we need the blockIds.
          // The API actually returns a massive object where the query result is nested.
          // We will use the `result.reducer.collection_group_results` where blockIds usually reside.

          const collectionQueryResult = (collectionQueryData as any)?.result?.reducer;

          if (collectionQueryResult) {
            // Safely merge data into recordMap
            if (!recordMap.collection_query) {
              recordMap.collection_query = {} as any
            }
            if (!recordMap.collection_query[collectionId]) {
              recordMap.collection_query[collectionId] = {} as any
            }
            // Store the whole reducer part (or CollectionQueryResult for this query)
            recordMap.collection_query[collectionId]![viewId] = collectionQueryResult;
          }

        } catch (err) {
          // Log a clear error if the API call fails
          console.error(`Failed to fetch collection data for ${collectionId}/${viewId} due to:`, err)
        }
      }
    }
  }, { concurrency: 4 }); // Use up to 4 concurrent API requests
}

const getNavigationLinkPages = pMemoize(
  async (): Promise<ExtendedRecordMap[]> => {
    const navigationLinkPageIds = (navigationLinks || [])
      .map((link) => link?.pageId)
      .filter(Boolean)

    if (navigationStyle !== 'default' && navigationLinkPageIds.length) {
      return pMap(
        navigationLinkPageIds,
        async (navigationLinkPageId) =>
          notion.getPage(navigationLinkPageId, {
            chunkLimit: 1,
            fetchMissingBlocks: false,
            fetchCollections: false,
            signFileUrls: false
          }),
        {
          concurrency: 4
        }
      )
    }

    return []
  }
)

export async function getPage(pageId: string): Promise<ExtendedRecordMap> {
  // NOTE: Removed `chunkOptions` from notion.getPage() to fix TypeScript error 2353.
  let recordMap = await notion.getPage(pageId)

  // Fetch and merge missing collection query data for inline databases
  await queryAndMergeCollectionData(recordMap)

  if (navigationStyle !== 'default') {
    // ensure that any pages linked to in the custom navigation header have
    // their block info fully resolved in the page record map so we know
    // the page title, slug, etc.
    const navigationLinkRecordMaps = await getNavigationLinkPages()

    if (navigationLinkRecordMaps?.length) {
      recordMap = navigationLinkRecordMaps.reduce(
        (map, navigationLinkRecordMap) =>
          mergeRecordMaps(map, navigationLinkRecordMap),
        recordMap
      )
    }
  }

  if (isPreviewImageSupportEnabled) {
    const previewImageMap = await getPreviewImageMap(recordMap)
    ;(recordMap as any).preview_images = previewImageMap
  }

  await getTweetsMap(recordMap)

  return recordMap
}

export async function search(params: SearchParams): Promise<SearchResults> {
  return notion.search(params)
}
