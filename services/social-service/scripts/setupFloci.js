import { CreateBucketCommand, HeadBucketCommand, PutBucketCorsCommand,
  PutBucketLifecycleConfigurationCommand } from "@aws-sdk/client-s3";
import dotenv from "dotenv";
import { closeMediaStorage, getMediaStorage } from "../src/config/mediaStorage.js";

dotenv.config({ quiet: true });
const { client, bucket: Bucket } = getMediaStorage();
const endpoint = process.env.FLOCI_ENDPOINT;

try {
  const health = await fetch(endpoint + "/_localstack/health", { signal: AbortSignal.timeout(5000) });
  if ((await health.json()).services?.s3 !== "running") throw new Error("Floci S3 is not running");
  try {
    await client.send(new HeadBucketCommand({ Bucket }));
  } catch (error) {
    if (error.$metadata?.httpStatusCode !== 404) throw error;
    await client.send(new CreateBucketCommand({ Bucket }));
  }
  const anonymous = await fetch(endpoint + "/" + Bucket + "?list-type=2", { redirect: "error" });
  await anonymous.body?.cancel();
  if (anonymous.status !== 403) {
    throw new Error("Restart Floci with FLOCI_SERVICES_S3_ENFORCE_AUTH=true before uploading.");
  }
  await client.send(new PutBucketCorsCommand({
    Bucket,
    CORSConfiguration: { CORSRules: [{
      AllowedOrigins: [process.env.CLIENT_URL || "http://localhost:5173"],
      AllowedMethods: ["PUT"], AllowedHeaders: ["content-type"], MaxAgeSeconds: 300
    }] }
  }));
  await client.send(new PutBucketLifecycleConfigurationCommand({
    Bucket,
    LifecycleConfiguration: { Rules: [{
      ID: "expire-unfinished-uploads", Status: "Enabled", Filter: { Prefix: "pending/" },
      Expiration: { Days: 1 }
    }] }
  }));
  console.log("Private Floci bucket ready:", Bucket, "at", endpoint);
} finally {
  closeMediaStorage();
}
