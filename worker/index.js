"use strict";

/**
 * Worker do cliente: consome o Redis Stream de eventos de post e mantém
 * a coleção do MongoDB DESTE cliente sincronizada.
 *
 * - Fila única (STREAM_KEY) com o tipo no campo `action`.
 * - Cada cliente usa seu próprio consumer group (CLIENT_ID): assim todos os
 *   clientes recebem todos os eventos (fan-out), cada um com seu próprio offset,
 *   com replay e ack (entrega ao menos uma vez).
 */

const Redis = require("ioredis");
const { MongoClient } = require("mongodb");

const STREAM = process.env.STREAM_KEY || "posts:events";
const GROUP = process.env.CLIENT_ID || "client-default";
const CONSUMER = process.env.CONSUMER_NAME || "consumer-1";

const REDIS_HOST = process.env.REDIS_HOST || "redis";
const REDIS_PORT = parseInt(process.env.REDIS_PORT || "6379", 10);

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://mongo:27017";
const MONGODB_DB = process.env.MONGODB_DB || "wordpress";
const MONGODB_COLLECTION = process.env.MONGODB_COLLECTION || "posts";

const redis = new Redis({ host: REDIS_HOST, port: REDIS_PORT });

// ioredis devolve os fields como array plano [k1, v1, k2, v2, ...]
function fieldsToObject(arr) {
  const obj = {};
  for (let i = 0; i < arr.length; i += 2) obj[arr[i]] = arr[i + 1];
  return obj;
}

async function handle(col, msg) {
  const action = msg.action;
  const id = parseInt(msg.id, 10);

  if (action === "trashed" || action === "deleted") {
    await col.deleteOne({ _id: id });
    console.log(`[worker:${GROUP}] ${action} _id=${id}`);
    return;
  }

  // published / updated -> upsert do documento no formato _embed
  const post = JSON.parse(msg.payload);
  post._id = id;
  post._synced_at = new Date().toISOString();
  await col.replaceOne({ _id: id }, post, { upsert: true });
  console.log(`[worker:${GROUP}] ${action} _id=${id}`);
}

async function main() {
  const mongo = await new MongoClient(MONGODB_URI).connect();
  const col = mongo.db(MONGODB_DB).collection(MONGODB_COLLECTION);

  // Cria o consumer group (idempotente). MKSTREAM cria o stream se não existir.
  // '0' = começa do início (faz backfill do que já estiver no stream).
  try {
    await redis.xgroup("CREATE", STREAM, GROUP, "0", "MKSTREAM");
    console.log(`[worker:${GROUP}] consumer group criado`);
  } catch (e) {
    if (!String(e.message).includes("BUSYGROUP")) throw e;
    console.log(`[worker:${GROUP}] consumer group já existe`);
  }

  console.log(`[worker:${GROUP}] consumindo stream "${STREAM}" como "${CONSUMER}"`);

  // Tempo (ms) sem ack a partir do qual uma mensagem pendente é reivindicada
  // e reprocessada (cobre falhas e workers que morreram no meio).
  const MIN_IDLE_MS = parseInt(process.env.RECLAIM_IDLE_MS || "30000", 10);

  // Loop principal:
  //  1) reivindica e reprocessa pendências antigas (PEL) via XAUTOCLAIM
  //  2) lê e processa mensagens novas (BLOCK)
  while (true) {
    try {
      await reclaimPending(col, MIN_IDLE_MS);
    } catch (e) {
      console.error(`[worker:${GROUP}] erro no reclaim:`, e.message);
    }

    let res;
    try {
      res = await redis.xreadgroup(
        "GROUP", GROUP, CONSUMER,
        "COUNT", 10,
        "BLOCK", 5000,
        "STREAMS", STREAM, ">"
      );
    } catch (e) {
      console.error(`[worker:${GROUP}] erro no xreadgroup:`, e.message);
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }

    if (!res) continue; // timeout do BLOCK, sem mensagens

    for (const [, entries] of res) {
      await processEntries(col, entries);
    }
  }
}

/**
 * Processa um lote de entradas, dando ack nas que tiveram sucesso.
 * Em caso de erro, NÃO dá ack — a mensagem fica pendente e é reprocessada
 * depois pelo reclaimPending.
 */
async function processEntries(col, entries) {
  for (const [entryId, fields] of entries) {
    const msg = fieldsToObject(fields);
    try {
      await handle(col, msg);
      await redis.xack(STREAM, GROUP, entryId);
    } catch (err) {
      console.error(`[worker:${GROUP}] falha ao processar ${entryId}:`, err.message);
    }
  }
}

/**
 * Reivindica mensagens pendentes (entregues e não ackadas) ociosas há mais
 * de minIdleMs — inclusive de consumers que morreram — e as reprocessa.
 */
async function reclaimPending(col, minIdleMs) {
  let cursor = "0-0";
  do {
    // XAUTOCLAIM <stream> <group> <consumer> <min-idle> <start> COUNT n
    const res = await redis.xautoclaim(
      STREAM, GROUP, CONSUMER, minIdleMs, cursor, "COUNT", 50
    );
    // Redis 7: [nextCursor, entries, deletedIds]
    const nextCursor = res[0];
    const entries = res[1] || [];
    if (entries.length > 0) {
      console.log(`[worker:${GROUP}] reprocessando ${entries.length} pendência(s)`);
      await processEntries(col, entries);
    }
    cursor = nextCursor;
  } while (cursor !== "0-0");
}

main().catch((e) => {
  console.error("[worker] fatal:", e);
  process.exit(1);
});
