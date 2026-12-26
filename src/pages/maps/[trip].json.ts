// The detailed maps, fetched when someone opens a trip on the Photos page.
import type { APIRoute } from 'astro';
import { getTrips } from '../../lib/content';

export const getStaticPaths = async () =>
  (await getTrips()).flatMap(({ slug, map }) => (map ? [{ params: { trip: slug }, props: { map } }] : []));

export const GET: APIRoute = ({ props }) => {
  // The page already has the simple version.
  const { simple, simpleBorders, origin, ...detail } = props.map;
  return Response.json(detail);
};
