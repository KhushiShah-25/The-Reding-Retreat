import { randomUUID } from "node:crypto";
import amqp from "amqplib";
import { sql } from "./db.js";
import { CACHE_INVALIDATION_QUEUE } from "./cacheQueue.js";

let channel: amqp.ConfirmChannel | undefined;
let connected = false;
let connection: amqp.ChannelModel | undefined;
let connecting: Promise<void> | undefined;
let reconnectTimer: NodeJS.Timeout | undefined;
let outboxTimer: NodeJS.Timeout | undefined;
let reconnectDelay = 1_000;
let flushing = false;

export const isRabbitMQReady = () => connected && Boolean(channel);

function scheduleReconnect() {
  connected = false;
  channel = undefined;
  connection = undefined;
  if (reconnectTimer) return;

  reconnectTimer = setTimeout(async () => {
    reconnectTimer = undefined;
    try {
      await openConnection();
      reconnectDelay = 1_000;
      console.log(JSON.stringify({ level: "info", service: "author", event: "rabbitmq_reconnected" }));
      void flushPendingCacheInvalidations();
    } catch {
      reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
      console.error(JSON.stringify({ level: "error", service: "author", event: "rabbitmq_reconnect_failed", retry_in_ms: reconnectDelay }));
      scheduleReconnect();
    }
  }, reconnectDelay);
  reconnectTimer.unref();
}

async function openConnection() {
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

    connection = nextConnection;
    channel = nextChannel;
    connected = true;

    const onDisconnect = () => {
      if (connection !== nextConnection) return;
      scheduleReconnect();
    };
    nextConnection.on("error", () => {
      console.error(JSON.stringify({ level: "error", service: "author", event: "rabbitmq_connection_error" }));
    });
    nextConnection.on("close", onDisconnect);
    nextChannel.on("error", () => {
      console.error(JSON.stringify({ level: "error", service: "author", event: "rabbitmq_channel_error" }));
    });
    nextChannel.on("close", onDisconnect);
    console.log(JSON.stringify({ level: "info", service: "author", event: "rabbitmq_connected" }));
  })();

  try {
    await connecting;
  } finally {
    connecting = undefined;
  }
}

export const connectRabbitMQ = async () => {
  await openConnection();
  if (!outboxTimer) {
    outboxTimer = setInterval(() => void flushPendingCacheInvalidations(), 5_000);
    outboxTimer.unref();
  }
};

async function publishEvent(eventId: string, keys: string[]) {
  if (!channel || !isRabbitMQReady()) throw new Error("RabbitMQ is not connected");
  await channel.assertQueue(CACHE_INVALIDATION_QUEUE, { durable: true });
  channel.sendToQueue(
    CACHE_INVALIDATION_QUEUE,
    Buffer.from(JSON.stringify({ eventId, action: "invalidateCache", keys })),
    { persistent: true, contentType: "application/json", messageId: eventId }
  );
  await channel.waitForConfirms();
}

export async function flushPendingCacheInvalidations() {
  if (flushing || !isRabbitMQReady()) return;
  flushing = true;
  try {
    const pending = await sql`
      SELECT event_id, keys, attempts
      FROM cache_invalidation_outbox
      WHERE delivered_at IS NULL AND next_attempt_at <= CURRENT_TIMESTAMP
      ORDER BY created_at
      LIMIT 25
    `;

    for (const event of pending) {
      try {
        await publishEvent(String(event.event_id), event.keys as string[]);
        await sql`UPDATE cache_invalidation_outbox SET delivered_at = CURRENT_TIMESTAMP, last_error = NULL WHERE event_id = ${event.event_id}`;
      } catch {
        const attempts = Number(event.attempts || 0) + 1;
        const delaySeconds = Math.min(300, 2 ** Math.min(attempts, 8));
        await sql`
          UPDATE cache_invalidation_outbox
          SET attempts = ${attempts},
              next_attempt_at = CURRENT_TIMESTAMP + (${delaySeconds} * INTERVAL '1 second'),
              last_error = 'RabbitMQ publish failed'
          WHERE event_id = ${event.event_id}
        `;
        console.error(JSON.stringify({ level: "error", service: "author", event: "cache_invalidation_publish_failed", event_id: event.event_id, attempts, retry_in_seconds: delaySeconds }));
        break;
      }
    }
  } catch (error) {
    const code = (error as { code?: unknown })?.code;
    console.error(JSON.stringify({
      level: "error", service: "author", event: "cache_outbox_poll_failed",
      ...(typeof code === "string" && /^[A-Z0-9_-]{2,16}$/.test(code) ? { error_code: code } : {}),
    }));
  } finally {
    flushing = false;
  }
}

export async function getCacheOutboxMetrics() {
  const rows = await sql`
    SELECT
      COUNT(*) FILTER (WHERE delivered_at IS NULL) AS pending,
      COUNT(*) FILTER (WHERE delivered_at IS NULL AND attempts > 0) AS retrying
    FROM cache_invalidation_outbox
  `;
  return {
    pending: Number(rows[0]?.pending || 0),
    retrying: Number(rows[0]?.retrying || 0),
  };
}

export const publishToQueue = async (queueName: string, message: unknown) => {
  if (!channel || !isRabbitMQReady()) throw new Error("RabbitMQ channel is not initialized");
  await channel.assertQueue(queueName, { durable: true });
  channel.sendToQueue(queueName, Buffer.from(JSON.stringify(message)), { persistent: true });
  await channel.waitForConfirms();
};

export const invalidateChacheJob = async (cacheKeys: string[]) => {
  const keys = [...new Set(cacheKeys)].filter((key) => /^(blogs|blog):/.test(key)).slice(0, 20);
  if (!keys.length) return;

  const eventId = randomUUID();
  await sql`
    INSERT INTO cache_invalidation_outbox (event_id, keys)
    VALUES (${eventId}, ${JSON.stringify(keys)}::jsonb)
  `;

  try {
    await publishEvent(eventId, keys);
    await sql`UPDATE cache_invalidation_outbox SET delivered_at = CURRENT_TIMESTAMP WHERE event_id = ${eventId}`;
  } catch {
    console.error(JSON.stringify({ level: "error", service: "author", event: "cache_invalidation_queued_for_retry", event_id: eventId, key_count: keys.length }));
  }
};
