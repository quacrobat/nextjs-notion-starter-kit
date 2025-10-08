// lib/notion.ts (Full replacement for existing content)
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

  for (const view of collectionViews) {
    const collectionId = view.collection_id
    // Use view_ids[0] for collection_view, or just view.id for collection_view_page
    const viewId = view.type === 'collection_view' ? view.view_ids[0] : view.id

    // Only query if the result is missing from recordMap.collection_query
    if (collectionId && viewId && !recordMap.collection_query?.[collectionId]?.[viewId]) {
      const collection = recordMap.collection[collectionId]?.value
      const collectionView = recordMap.collection_view[viewId]?.value

      if (collection && collectionView) {
        try {
          console.log(`fetching missing collection data for ${collectionId}/${viewId}`)

          const collectionQueryData = await notion.getCollectionData(
            collectionId,
            viewId,
            collection,
            collectionView
          )

          // Safely merge data into recordMap
          if (!recordMap.collection_query) {
            recordMap.collection_query = {} as any
          }
          if (!recordMap.collection_query[collectionId]) {
            recordMap.collection_query[collectionId] = {} as any
          }
          recordMap.collection_query[collectionId][viewId] = collectionQueryData

        } catch (err) {
          // Log a clear error if the API call fails
          console.error(`Failed to fetch collection data for ${collectionId}/${viewId}`, err)
        }
      } else {
         // Log if the blocks required for the query are missing, which means main fetch was incomplete.
         console.warn(`Skipping collection query merge because collection/view is missing for ${collectionId}/${viewId}`)
      }
    }
  }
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
