const IMPLEMENTED_GAMES = ['soccer', 'memory', 'bomb'];

const GAME_META = {
  soccer: { id: 'soccer', label: '⚽ 射门大作战', minPlayers: 2, maxActive: 2 },
  memory: { id: 'memory', label: '🧩 记忆翻翻乐', minPlayers: 1, maxActive: 4 },
  bomb: { id: 'bomb', label: '💣 炸弹传递', minPlayers: 3, maxActive: 8 },
};

function createGame(gameId, room, options = {}) {
  switch (gameId) {
    case 'soccer': return new (require('./soccer'))(room, options);
    case 'memory': return new (require('./memory'))(room, options);
    case 'bomb': return new (require('./bomb'))(room, options);
    default: throw new Error(`Unknown game: ${gameId}`);
  }
}

function awardPartyPoints(rankings) {
  const points = [3, 2, 1];
  return rankings.map((r, i) => ({
    playerId: r.playerId,
    name: r.name,
    rank: i + 1,
    roundPoints: points[i] ?? 1,
  }));
}

module.exports = {
  IMPLEMENTED_GAMES,
  GAME_META,
  createGame,
  awardPartyPoints,
};
