const crypto = require('crypto');
const { randomAvatar } = require('../registry');

let botCounter = 0;

function createBot() {
  botCounter += 1;
  return {
    id: `bot_${crypto.randomBytes(4).toString('hex')}`,
    name: `小Bot${botCounter}`,
    avatar: randomAvatar(),
  };
}

function pickSoccerDive(ballVx, cw) {
  const target = cw / 2 + ballVx * 8;
  if (target < cw / 3) return -1;
  if (target > (cw * 2) / 3) return 1;
  return 0;
}

function pickMemoryCard(cards, flipped) {
  const unmatched = cards.map((c, i) => ({ c, i })).filter((x) => !x.c.matched && !flipped.includes(x.i));
  if (flipped.length === 1) {
    const first = cards[flipped[0]];
    const match = unmatched.find((x) => x.c.emoji === first.emoji && x.i !== flipped[0]);
    if (match) return match.i;
  }
  const hidden = unmatched.filter((x) => !flipped.includes(x.i));
  if (!hidden.length) return 0;
  return hidden[crypto.randomInt(hidden.length)].i;
}

function shouldBombPass(fuseRemaining, playerCount) {
  return fuseRemaining < 3 + crypto.randomInt(4);
}

module.exports = { createBot, pickSoccerDive, pickMemoryCard, shouldBombPass };
