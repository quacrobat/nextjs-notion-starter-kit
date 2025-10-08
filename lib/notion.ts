import {
  type ExtendedRecordMap,
  type SearchParams,
  type SearchResults,
  type CollectionQueryResult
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

// new utility function to query and inject collection data
async function queryAndMergeCollectionData(recordMap: ExtendedRecordMap) {
  const collectionViews = Object.values(recordMap.block)
    .map(b => b.value)
    .filter(b => b && (b.type === 'collection_view' || b.type === 'collection_view_page'))

  for (const view of collectionViews) {
    const collectionId = view.collection_id
    // Use view_ids[0] for collection_view, or just view.id for collection_view_page
    const viewId = view.type === 'collection_view' ? view.view_ids[0] : view.id

    if (collectionId && viewId && !recordMap.collection_query?.[collectionId]?.[viewId]) {
      const collection = recordMap.collection[collectionId]?.value
      const collectionView = recordMap.collection_view[viewId]?.value

      if (collection && collectionView) {
        try {
          const collectionQueryData = await notion.getCollectionData(
            collectionId,
            viewId,
            collection,
            collectionView
          )

          if (!recordMap.collection_query) {
            recordMap.collection_query = {}
          }
          if (!recordMap.collection_query[collectionId]) {
            recordMap.collection_query[collectionId] = {}
          }
          recordMap.collection_query[collectionId][viewId] = collectionQueryData as unknown as CollectionQueryResult

        } catch (err) {
          console.error(`Failed to fetch collection data for ${collectionId}/${viewId}`, err)
        }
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
