import { MetadataRoute } from 'next'
import { collections, products } from '@/data/collections'
import { absoluteUrl, routes } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
    return [
        {
            url: absoluteUrl(routes.home),
            lastModified: new Date(),
            changeFrequency: 'weekly',
            priority: 1,
        },
        ...[
            routes.shop,
            routes.service,
            routes.serviceCustomize,
            ...collections.map(collection => `/collections/${collection.slug}`),
            ...products.map(product => `/collections/${product.collectionSlug}/${product.slug}`),
        ].map(path => ({
            url: absoluteUrl(path),
            lastModified: new Date(),
            changeFrequency: 'weekly' as const,
            priority: 0.9,
        })),
        {
            url: absoluteUrl(routes.community),
            lastModified: new Date(),
            changeFrequency: 'daily',
            priority: 0.8,
        },
        {
            url: absoluteUrl(routes.identity),
            lastModified: new Date(),
            changeFrequency: 'monthly',
            priority: 0.7,
        },
    ]
}
