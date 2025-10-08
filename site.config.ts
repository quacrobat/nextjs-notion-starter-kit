import { siteConfig } from './lib/site-config'

export default siteConfig({
  // the site's root Notion page (required)
  // rootNotionPageId: '7875426197cf461698809def95960ebf',
  rootNotionPageId: '6f73ecde78ac4071ada929633216bed5',

  // if you want to restrict pages to a single notion workspace (optional)
  // (this should be a Notion ID; see the docs for how to extract this)
  rootNotionSpaceId: null,

  // basic site info (required)
  name: 'Ayssar Arida Portfolio',
  domain: 'ayssararida.com',
  author: 'Ayssar Arida',

  // open graph metadata (optional)
  description: 'Ayssar Arida\'s portfolio website',

  // social usernames (optional)
  twitter: 'ayssar',
  // github: 'transitive-bullshit',
  linkedin: 'ayssar',
  // newsletter: '#', // optional newsletter URL
  // youtube: '#', // optional youtube channel name or `channel/UCGbXXXXXXXXXXXXXXXXXXXXXX`

  // default notion icon and cover images for site-wide consistency (optional)
  // page-specific values will override these site-wide defaults
  defaultPageIcon: null,
  defaultPageCover: null,
  defaultPageCoverPosition: 0.5,

  // whether or not to enable support for LQIP preview images (optional)
  isPreviewImageSupportEnabled: true,

  // whether or not redis is enabled for caching generated preview images (optional)
  // NOTE: if you enable redis, you need to set the `REDIS_HOST` and `REDIS_PASSWORD`
  // environment variables. see the readme for more info
  isRedisEnabled: false,

  // map of notion page IDs to URL paths (optional)
  // any pages defined here will override their default URL paths
  // example:
  //
  // pageUrlOverrides: {
  //   '/foo': '067dd719a912471ea9a3ac10710e7fdf',
  //   '/bar': '0be6efce9daf42688f65c76b89f8eb27'
  // }
  pageUrlOverrides: null,

  // whether to use the default notion navigation style or a custom one with links to
  // important pages
  // navigationStyle: 'default'
  navigationStyle: 'custom',
  navigationLinks: [
    {
      title: 'About',
      pageId: '907075fb408142878f8069eb0f524ec8'
    },
    {
      title: 'Contact',
      pageId: '05c44836b6964b799329603447a104fd'
    },
    {
      title: 'Posts',
      pageId: '6a5123b2bd334e47911c8c700ea7bf98'
    },
    {
      title: 'Other Destinations',
      pageId: '256aa1b16e524ae184ef4f249ab54654'
    }
  ]
})
