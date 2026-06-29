function register(ws, ctx) {
  const { userStore } = ctx;

  ws._on('pet:sync', () => {
    const user = userStore.getUser(ws._userId);
    if (!user) return;
    const income = userStore.collectOfflineIncome(user);
    ws.send(JSON.stringify({
      type: 'pet:sync',
      data: { ...userStore.snapshot(user), offlineEarned: income.earned },
    }));
  });

  ws._on('pet:action', (data) => {
    const result = userStore.petAction(ws._userId, data.action, data.petId);
    if (!result.ok) {
      ws.send(JSON.stringify({ type: 'error', data: { message: result.error } }));
      return;
    }
    ws.send(JSON.stringify({ type: 'pet:sync', data: result.user }));
  });
}

module.exports = { register };
