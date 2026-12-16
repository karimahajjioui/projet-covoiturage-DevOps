const amqp = require('amqplib');
const QUEUE = 'notifications';
let channel = null;
let connecting = false;
const pending = []; // événements en attente si RabbitMQ est indisponible

function flush() {
  while (channel && pending.length) {
    const event = pending.shift();
    try {
      channel.sendToQueue(QUEUE, Buffer.from(JSON.stringify(event)), { persistent: true });
    } catch (err) {
      pending.unshift(event);
      channel = null;
      return;
    }
  }
}

function reconnectLater() {
  channel = null;
  setTimeout(connect, 3000);
}

// Se connecte en arrière-plan, se reconnecte toute seule, ne fait jamais planter le service
async function connect() {
  if (!process.env.RABBITMQ_URL || connecting) return;
  connecting = true;
  try {
    const conn = await amqp.connect(process.env.RABBITMQ_URL);
    conn.on('error', () => {});
    conn.on('close', () => {
      console.log('RabbitMQ déconnecté, reconnexion...');
      reconnectLater();
    });
    const ch = await conn.createChannel();
    ch.on('error', () => {});
    ch.on('close', () => { channel = null; });
    await ch.assertQueue(QUEUE, { durable: true });
    channel = ch;
    console.log('RabbitMQ connecté');
    flush();
  } catch (err) {
    console.log('RabbitMQ pas prêt, nouvelle tentative dans 3 secondes...');
    reconnectLater();
  } finally {
    connecting = false;
  }
}

// Ne lève jamais d'erreur : la réservation reste valide même si RabbitMQ est coupé.
// L'événement est gardé en mémoire et envoyé dès que RabbitMQ revient.
function publish(event) {
  if (pending.length > 1000) pending.shift();
  pending.push(event);
  flush();
  if (!channel) connect();
}

module.exports = { connect, publish };