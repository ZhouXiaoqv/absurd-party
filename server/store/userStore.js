const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

const DEFAULT_PETS = [
  { id: 0, emoji: '🥔', name: '摸鱼土豆', desc: '什么都不干，就躺在那儿产金币。', owned: true, level: 1, happiness: 80, income: 5, cost: 0 },
  { id: 1, emoji: '🦆', name: '尖叫鸭', desc: '每隔30秒随机尖叫一次，吵到隔壁宠物。', owned: true, level: 1, happiness: 60, income: 8, cost: 0 },
  { id: 2, emoji: '🧠', name: '秃头大脑', desc: '越用越聪明但越聪明越秃。', owned: false, level: 1, happiness: 70, income: 12, cost: 300 },
  { id: 3, emoji: '💃', name: '社恐蘑菇', desc: '躲在角落不说话，但偷偷写日记。', owned: false, level: 1, happiness: 40, income: 10, cost: 500 },
  { id: 4, emoji: '🧅', name: '戏精洋葱', desc: '动不动就哭，一哭水漫金山。', owned: false, level: 1, happiness: 50, income: 15, cost: 800 },
  { id: 5, emoji: '🐔', name: '肌肉鸡', desc: '每天健身8小时的鸡，胸肌比头大。', owned: false, level: 1, happiness: 90, income: 20, cost: 1200 },
];

class UserStore {
  constructor() {
    this.users = new Map();
    this._load();
  }

  _load() {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(USERS_FILE)) {
      fs.writeFileSync(USERS_FILE, '{}');
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      for (const [id, user] of Object.entries(raw)) {
        this.users.set(id, user);
      }
    } catch {
      fs.writeFileSync(USERS_FILE, '{}');
    }
  }

  _save() {
    const obj = Object.fromEntries(this.users);
    fs.writeFileSync(USERS_FILE, JSON.stringify(obj, null, 2));
  }

  createUser(name) {
    const id = crypto.randomBytes(8).toString('hex');
    const now = Date.now();
    const user = {
      id,
      name: name.slice(0, 16),
      coins: 500,
      pets: JSON.parse(JSON.stringify(DEFAULT_PETS)),
      lastCollectAt: now,
      createdAt: now,
    };
    this.users.set(id, user);
    this._save();
    return user;
  }

  getUser(id) {
    return this.users.get(id) || null;
  }

  updateUser(id, patch) {
    const user = this.users.get(id);
    if (!user) return null;
    Object.assign(user, patch);
    this._save();
    return user;
  }

  collectOfflineIncome(user) {
    const now = Date.now();
    const elapsed = Math.min(now - (user.lastCollectAt || now), 8 * 60 * 60 * 1000);
    const minutes = Math.floor(elapsed / 60000);
    let earned = 0;
    for (const p of user.pets) {
      if (p.owned) earned += p.income * p.level * minutes;
    }
    user.coins += earned;
    user.lastCollectAt = now;
    this._save();
    return { earned, coins: user.coins };
  }

  petAction(userId, action, petId) {
    const user = this.users.get(userId);
    if (!user) return { ok: false, error: '用户不存在' };
    const pet = user.pets.find((p) => p.id === petId);
    if (!pet) return { ok: false, error: '宠物不存在' };

    if (action === 'unlock') {
      if (pet.owned) return { ok: false, error: '已拥有' };
      if (user.coins < pet.cost) return { ok: false, error: '金币不足' };
      user.coins -= pet.cost;
      pet.owned = true;
    } else if (action === 'feed') {
      if (!pet.owned) return { ok: false, error: '未解锁' };
      if (user.coins < 50) return { ok: false, error: '金币不足' };
      user.coins -= 50;
      pet.happiness = Math.min(100, pet.happiness + 15);
      if (pet.happiness >= 90 && pet.level < 10) {
        pet.level += 1;
        pet.happiness = 70;
      }
    } else if (action === 'play') {
      if (!pet.owned) return { ok: false, error: '未解锁' };
      pet.happiness = Math.min(100, pet.happiness + 8);
    } else {
      return { ok: false, error: '未知操作' };
    }

    this._save();
    return { ok: true, user: this.snapshot(user) };
  }

  addCoins(userId, amount) {
    const user = this.users.get(userId);
    if (!user) return;
    user.coins += amount;
    this._save();
  }

  snapshot(user) {
    return {
      coins: user.coins,
      pets: user.pets,
      lastCollectAt: user.lastCollectAt,
    };
  }
}

module.exports = { UserStore, DEFAULT_PETS };
