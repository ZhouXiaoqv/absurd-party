import { Net } from './net.js';
import { state, showToast, sfx, confetti } from './app.js';

export function initPets() {
  document.getElementById('petModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'petModal') e.target.classList.remove('show');
  });
  document.getElementById('btnFeedPet')?.addEventListener('click', () => petAction('feed'));
  document.getElementById('btnPlayPet')?.addEventListener('click', () => petAction('play'));
  window.addEventListener('pets-update', renderPets);
}

function renderPets() {
  document.getElementById('coinCount').textContent = state.coins;
  const g = document.getElementById('petGrid');
  if (!g) return;
  g.innerHTML = state.pets.map((p) => `
    <div class="pet-card ${p.owned ? 'owned' : 'locked'}" data-pet="${p.id}">
      ${p.owned ? `<div class="pet-level">Lv.${p.level}</div>` : ''}
      <div class="pet-emoji" style="animation-delay:${p.id * 0.3}s">${p.emoji}</div>
      <div class="pet-name">${p.name}</div>
      <div class="pet-desc">${p.desc.slice(0, 20)}...</div>
      ${p.owned ? `
        <div class="pet-stats"><span>💰 ${p.income * p.level}/分</span><span>😊 ${p.happiness}%</span></div>
        <div class="pet-happiness"><div class="pet-happiness-fill" style="width:${p.happiness}%"></div></div>
      ` : `<div class="pet-lock">🔒 ${p.cost} 金币解锁</div>`}
    </div>
  `).join('');

  g.querySelectorAll('.pet-card').forEach((card) => {
    card.addEventListener('click', () => openPetDetail(Number(card.dataset.pet)));
  });
}

function openPetDetail(id) {
  const p = state.pets.find((x) => x.id === id);
  if (!p) return;
  state.selectedPet = id;
  if (!p.owned) {
    Net.send('pet:action', { action: 'unlock', petId: id });
    sfx('coin');
    return;
  }
  document.getElementById('modalEmoji').textContent = p.emoji;
  document.getElementById('modalName').textContent = p.name;
  document.getElementById('modalDesc').textContent = p.desc;
  document.getElementById('modalLevel').textContent = p.level;
  document.getElementById('modalHappy').textContent = p.happiness;
  document.getElementById('modalIncome').textContent = p.income * p.level;
  document.getElementById('petModal').classList.add('show');
  sfx('click');
}

function petAction(action) {
  if (state.selectedPet == null) return;
  Net.send('pet:action', { action, petId: state.selectedPet });
  sfx(action === 'feed' ? 'coin' : 'bounce');
}
