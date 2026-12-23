// The bucket's size, from Cloudflare's GraphQL analytics. Video loads are not read from here: opening one
// video also loads its neighbours, so Cloudflare can't tell which one was watched.
export const cloudflareConfigured = () => !!process.env.CF_ANALYTICS_TOKEN && !!process.env.CF_ZONE_ID;

async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.CF_ANALYTICS_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Cloudflare ${res.status}`);
  const json = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length || !json.data) throw new Error(`Cloudflare: ${json.errors?.[0]?.message?.slice(0, 120) ?? 'no data'}`);
  return json.data;
}

export async function storage() {
  type Data = {
    viewer: { accounts: { r2StorageAdaptiveGroups: { max: { payloadSize: number; objectCount: number } }[] }[] };
  };
  const since = new Date(Date.now() - 2 * 86400e3).toISOString();
  const data = await graphql<Data>(
    `query ($account: String!, $bucket: String!, $since: Time!) {
      viewer { accounts(filter: { accountTag: $account }) {
        r2StorageAdaptiveGroups(limit: 1, filter: { datetime_geq: $since, bucketName: $bucket }, orderBy: [datetime_DESC]) {
          max { payloadSize objectCount }
          dimensions { datetime } # Cloudflare only sorts by fields that are asked for
        }
      } }
    }`,
    { account: process.env.R2_ACCOUNT_ID, bucket: process.env.R2_BUCKET_NAME, since }
  );
  const row = data.viewer.accounts[0]?.r2StorageAdaptiveGroups[0]?.max;
  return row ? { bytes: row.payloadSize, objects: row.objectCount } : null;
}
