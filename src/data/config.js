export const contributions = {
  users: [ "skylerspaeth", "sspaeth-r7" ]
};

// Post and series photos are stored in Cloudflare R2, not in git. These two values are the only place that says where.
// While baseUrl is empty (R2 not set up yet), `pnpm dev` shows the local files (resized on the fly) and a built site shows placeholders.
export const media = {
  baseUrl: "https://media.skylerspaeth.com", // the bucket's custom domain, e.g. "https://media.skylerspaeth.com" (no trailing slash)
  bucket: "skylerspaeth-media" // the R2 bucket's name, used by `pnpm photos` to upload
};

export const map = {
  // VersaTiles' dark vector style: free, no API key. Changing this one value moves tile hosts (a different
  // style would need the retheming in TravelMap.astro adapted to its layers).
  styleUrl: "https://tiles.versatiles.org/assets/styles/eclipse/style.json",
  // [[west, south], [east, north]]: the box the map is confined to and starts zoomed out on.
  // - Longitude: exactly one world wide (just under, see below), so nothing repeats. The seam is the
  //   Bering Strait (169W): mainland Alaska is on the left, and Russia (Chukotka, Wrangel), Fiji, Samoa and
  //   Tonga are whole on the right, which runs past 180 (190.998 is 169W on the next world copy).
  //   A full 360 breaks MapLibre's bounds math, hence the 0.002 shaved off.
  // - Latitude: the south edge (-58) is above Antarctica's coast (about -63), so none of it shows: it has no countries
  //   and would only make the rest of the map smaller.
  // Keep the card's aspect ratio in TravelMap.astro close to this box's shape (3:2: -58 and 83.9 make the box a hair wider than 3:2,
  //   so it fits the card with no leftover to drag vertically; Greenland's tip is about 83.6).
  bounds: [[-169, -58], [190.998, 83.9]]
};
