import { createHash } from "node:crypto";
import amqp from "amqplib";
import { redisClient } from "../server.js";
import { deleteKeysByPattern } from "./deleteByPattern.js";
import {
  CACHE_INVALIDATION_DEAD_LETTER_QUEUE,
  CACHE_INVALIDATION_MAX_RETRIES,
  CACHE_INVALIDATION_QUEUE,
  CACHE_INVALIDATION_RETRY_QUEUE,
  cacheInvalidationRetryQueueOptions,
  getFailureQueue,
  getRetryCount,
} from "./retryPolicy.js";

interface CacheInvalidationMessage {
  eventId?: string;
  action: string;
  keys: string[];
}

let connected = false;
let connection: amqp.ChannelModel | undefined;
let channel: amqp.ConfirmChannel | undefined;
let connecting: Promise<void> | undefined;
let reconnectTimer: NodeJS.Timeout | undefined;
let reconnectDelay = 1_000;
let consumerStats = { processed: 0, retried: 0, deadLettered: 0, rejected: 0 };

export const isCacheConsumerReady = () => connected && Boolean(channel);
export const getCacheConsumerMetrics = () => ({ ...consumerStats, connected: isCacheConsumerReady() });

function scheduleReconnect() {
  connected = false;
  channel = undefined;
  connection = undefined;
  if (reconnectTimer) return;

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = undefined;
    try {
      await connectConsumer();
      reconnectDelay = 1_000;
      console.log(JSON.stringify({ level: "info", service: "blog", event: "rabbitmq_consumer_reconnected" }));
    } catch {
      reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
      console.error(JSON.stringify({ level: "error", service: "blog", event: "rabbitmq_consumer_reconnect_failed", retry_in_ms: reconnectDelay }));
      scheduleReconnect();
    }
  }, reconnectDelay);
  reconnectTimer.unref();
}

async function connectConsumer() {
  if (connecting) return connecting;
  connecting = (async () => {
    const nextConnection = await amqp.connect({
      protocol: "amqp",
      hostname: process.env.Rabbimq_Host,
      port: 5672,
      username: process.env.Rabbimq_Username,
      password: process.env.Rabbimq_Password,
    });
    const nextChannel = await nextConnection.createConfirmChannel();

    await nextChannel.assertQueue(CACHE_INVALIDATION_QUEUE, { durable: true });
    await nextChannel.assertQueue(CACHE_INVALIDATION_RETRY_QUEUE, cacheInvalidationRetryQueueOptions);
    await nextChannel.assertQueue(CACHE_INVALIDATION_DEAD_LETTER_QUEUE, { durable: true });
    await nextChannel.prefetch(10);

    connection = nextConnection;
    channel = nextChannel;
    connected = true;

    const onDisconnect = () => {
      if (connection !== nextConnection) return;
      scheduleReconnect();
    };
    nextConnection.on("error", () => {
      console.error(JSON.stringify({ level: "error", service: "blog", event: "rabbitmq_connection_error" }));
    });
    nextConnection.on("close", onDisconnect);
    nextChannel.on("error", () => {
      console.error(JSON.stringify({ level: "error", service: "blog", event: "rabbitmq_channel_error" }));
    });
    nextChannel.on("close", onDisconnect);

    await nextChannel.consume(CACHE_INVALIDATION_QUEUE, (message) => {
      if (message) void processMessage(nextChannel, message);
    });
    console.log(JSON.stringify({ level: "info", service: "blog", event: "rabbitmq_consumer_ready" }));
  })();

  try {
    await connecting;
  } finally {
    connecting = undefined;
  }
}

async function processMessage(consumerChannel: amqp.ConfirmChannel, msg: amqp.ConsumeMessage) {
  try {
    const content = JSON.parse(msg.content.toString()) as CacheInvalidationMessage;
    const validKeys = Array.isArray(content.keys) &&
      content.keys.length > 0 &&
      content.keys.length <= 20 &&
      content.keys.every((pattern) => typeof pattern === "string" && /^(blogs|blog):/.test(pattern));
    if (content.action !== "invalidateCache" || !validKeys) {
      consumerStats.rejected += 1;
      throw new Error("Invalid cache invalidation message");
    }

    const eventId = typeof content.eventId === "string" && /^[0-9a-f-]{16,64}$/i.test(content.eventId)
      ? content.eventId
      : createHash("sha256").update(msg.content).digest("hex");
    const processedKey = `cache-invalidation:processed:${eventId}`;
    if (await redisClient.get(processedKey)) {
      consumerChannel.ack(msg);
      return;
    }

    for (const pattern of content.keys) {
      const removed = await deleteKeysByPattern(redisClient, pattern);
      if (removed) console.log(JSON.stringify({ level: "info", service: "blog", event: "cache_keys_invalidated", event_id: eventId, pattern, removed }));
    }
    await redisClient.set(processedKey, "1", { EX: 24 * 60 * 60 });
    consumerStats.processed += 1;
    consumerChannel.ack(msg);
  } catch {
    const retryCount = getRetryCount(msg.properties.headers);
    const failureQueue = getFailureQueue(retryCount);
    const nextHeaders = {
      ...msg.properties.headers,
      "x-cache-retry-count": retryCount + 1,
    };

    try {
      consumerChannel.sendToQueue(failureQueue, msg.content, {
        persistent: true,
        headers: nextHeaders,
        messageId: msg.properties.messageId,
        contentType: msg.properties.contentType,
      });
      await consumerChannel.waitForConfirms();
      consumerChannel.ack(msg);
      if (failureQueue === CACHE_INVALIDATION_DEAD_LETTER_QUEUE) {
        consumerStats.deadLettered += 1;
        console.error(JSON.stringify({ level: "error", service: "blog", event: "cache_invalidation_dead_lettered", retry_count: retryCount + 1 }));
      } else {
        consumerStats.retried += 1;
        console.error(JSON.stringify({ level: "warn", service: "blog", event: "cache_invalidation_retry_scheduled", retry_count: retryCount + 1, max_retries: CACHE_INVALIDATION_MAX_RETRIES }));
      }
    } catch {
      try {
        consumerChannel.nack(msg, false, true);
      } catch {
        // The broker closes the delivery channel; unacked messages are requeued automatically.
      }
    }
  }
}

export const startCacheConsumer = async () => {
  await connectConsumer();
};
