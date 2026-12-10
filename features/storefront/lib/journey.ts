import { cache } from 'react'
import { publicRequest } from './graphql'
import type { Photo } from '../components/JourneyCard'

export type Departure = { id: string; startDate: string; endDate: string; placesLeft: number }
export type Journey = { slug: string; title: string; summary: string; description: string; included: string; cancellationPolicy: string; itinerary: { title: string; details: string }[] | null; days: number; pricePerTravelerCents: number; depositBps: number; balanceDueDays: number; currencyCode: string; destination?: { name: string; slug: string } | null; photo: Photo; departures: Departure[]; maxParty: number; holdMinutes: number }

export const getJourney = cache(async (slug: string) => (await publicRequest<{ publicJourney: Journey | null }>(`query($slug: String!) { publicJourney(slug: $slug) }`, { slug })).publicJourney)

/** "25% deposit now, the rest 60 days before departure" in the visitor's words. */
export const paymentLine = (j: Pick<Journey, 'depositBps' | 'balanceDueDays'>) => j.depositBps > 0 && j.depositBps < 10000 ? `${j.depositBps / 100}% deposit to book, the balance ${j.balanceDueDays} days before departure` : 'Paid in full when you book'
