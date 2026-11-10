const {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} = require('@aws-sdk/client-s3')
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner')

const bucket = process.env.AWS_BUCKET_NAME
const region = process.env.AWS_REGION || 'us-east-1'
const endpoint = process.env.AWS_S3_ENDPOINT
const configuredCredentials = process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
const client = bucket
  ? new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(configuredCredentials ? {
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        },
      } : {}),
    })
  : null

function isObjectStorageConfigured() {
  return Boolean(client && bucket)
}

function assertStorageConfiguration() {
  if (process.env.NODE_ENV === 'production' && !isObjectStorageConfigured()) {
    throw new Error('AWS_BUCKET_NAME must be configured for production file storage')
  }
}

async function putObject(key, body, contentType) {
  if (!client || !bucket) throw new Error('Object storage is not configured')
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    ...(key.startsWith('packages/') ? { ContentDisposition: 'attachment' } : {}),
  }))
}

async function objectExists(key) {
  if (!client || !bucket) return false
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return true
  } catch (error) {
    if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) return false
    throw error
  }
}

async function getObject(key) {
  if (!client || !bucket) throw new Error('Object storage is not configured')
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
}

async function getSignedAssetUrl(key) {
  if (!client || !bucket) throw new Error('Object storage is not configured')
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 })
}

function getPackageKey(downloadUrl) {
  const match = typeof downloadUrl === 'string'
    ? downloadUrl.match(/^s3:\/\/packages\/([a-zA-Z0-9._-]+\.zip)$/)
    : null
  return match ? `packages/${match[1]}` : null
}

module.exports = {
  getObject,
  getPackageKey,
  getSignedAssetUrl,
  assertStorageConfiguration,
  isObjectStorageConfigured,
  objectExists,
  putObject,
}
