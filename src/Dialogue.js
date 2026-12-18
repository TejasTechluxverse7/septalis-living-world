// Anime Visual Novel Dialogue Engine: FaceRig Speaker Portrait, Typewriter, Branching Choices, Auto/Skip & History

import { drawMonsterAnime } from './FaceRig.js';
import { drawPortraitBust } from './art/PortraitRenderer.js';
import { MONSTERS } from './data/monsters.js';

export class DialogueSystem {
  constructor(world) {
    this.world = world;
    this.active = false;
    this.nodes = [];
    this.nodeIdx = 0;
    this.charIdx = 0;
    this.typeAccum = 0;
    this.autoMode = false;
    this.autoTimer = 0;
    this.history = [];
    this.onComplete = null;
    this.onUpdateUI = null;
  }

  start(nodes, onComplete = null) {
    if (!nodes || nodes.length === 0) {
      if (onComplete) onComplete();
      return;
    }
    this.active = true;
    this.nodes = nodes;
    this.nodeIdx = 0;
    this.charIdx = 0;
    this.typeAccum = 0;
    this.autoTimer = 0;
    this.onComplete = onComplete;

    const first = nodes[0];
    this._recordHistory(first);
    this._speakCurrentNode();
    if (this.onUpdateUI) this.onUpdateUI();
  }

  _speakCurrentNode() {
    const n = this.currentNode;
    if (!n || !this.world.voice) return;
    const spk = n.speaker || 'Guide';
    let profile = 'Narrator';
    if (spk.includes('Malakor') || spk.includes('Demon King') || spk.includes('Demon Lord')) {
      profile = 'DemonKing';
    } else {
      const char = spk === 'Hero' ? this.world.hero?.character : this.world.characters.find((c) => c.name === spk || spk.includes(c.name));
      if (char) profile = char.species || 'Human';
    }
    this.world.voice.speak(n.text, profile, spk);
  }

  get currentNode() {
    return this.active ? this.nodes[this.nodeIdx] || null : null;
  }

  get visibleText() {
    const n = this.currentNode;
    if (!n) return '';
    return n.text.slice(0, this.charIdx);
  }

  get isLineFinished() {
    const n = this.currentNode;
    return n ? this.charIdx >= n.text.length : true;
  }

  update(dt) {
    if (!this.active) return;
    const n = this.currentNode;
    if (!n) {
      this.close();
      return;
    }

    if (this.charIdx < n.text.length) {
      this.typeAccum += dt * 46;
      const step = Math.floor(this.typeAccum);
      if (step > 0) {
        this.typeAccum -= step;
        this.charIdx = Math.min(n.text.length, this.charIdx + step);
        if (this.onUpdateUI) this.onUpdateUI();
      }
    } else if (this.autoMode && (!n.choices || n.choices.length === 0)) {
      this.autoTimer += dt;
      if (this.autoTimer >= 2.1) {
        this.autoTimer = 0;
        this.advance();
      }
    }
  }

  advance() {
    if (!this.active) return;
    const n = this.currentNode;
    if (!n) {
      this.close();
      return;
    }
    if (this.charIdx < n.text.length) {
      this.charIdx = n.text.length;
      if (this.onUpdateUI) this.onUpdateUI();
      return;
    }
    if (n.choices && n.choices.length > 0) return; // Wait for choice click

    this.nodeIdx++;
    this.charIdx = 0;
    this.autoTimer = 0;
    if (this.nodeIdx >= this.nodes.length) {
      this.close();
    } else {
      this._recordHistory(this.currentNode);
      this._speakCurrentNode();
      if (this.onUpdateUI) this.onUpdateUI();
    }
  }

  choose(choiceIdx) {
    const n = this.currentNode;
    if (!n || !n.choices || !n.choices[choiceIdx]) return;
    const ch = n.choices[choiceIdx];

    if (ch.setFlag && this.world.story) {
      this.world.story.setFlag(ch.setFlag, true);
    }
    if (ch.goldDelta && this.world.hero) {
      this.world.hero.gold += ch.goldDelta;
    }
    if (ch.moraleDelta && this.world.kingdoms) {
      for (const k of this.world.kingdoms.kingdoms) {
        k.morale = Math.min(100, Math.max(0, k.morale + ch.moraleDelta));
      }
    }
    if (ch.repDelta && this.world.hero) {
      this.world.hero.renown += ch.repDelta;
    }

    this.history.push({ speaker: 'Choice', text: ch.label });
    if (ch.reply) {
      // Insert speaker reply node right after current node
      this.nodes = [
        ...this.nodes.slice(0, this.nodeIdx + 1),
        { speaker: n.speaker, expr: 'happy', text: ch.reply },
        ...this.nodes.slice(this.nodeIdx + 1)
      ];
    }
    this.nodeIdx++;
    this.charIdx = 0;
    if (this.nodeIdx >= this.nodes.length) {
      this.close();
    } else {
      this._recordHistory(this.currentNode);
      this._speakCurrentNode();
      if (this.onUpdateUI) this.onUpdateUI();
    }
  }

  skip() {
    if (!this.active) return;
    for (let i = this.nodeIdx; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.choices && n.choices[0]?.setFlag && this.world.story) {
        this.world.story.setFlag(n.choices[0].setFlag, true);
      }
    }
    this.close();
  }

  close() {
    this.active = false;
    this.world.voice?.stop();
    const cb = this.onComplete;
    this.onComplete = null;
    if (this.onUpdateUI) this.onUpdateUI();
    if (cb) cb();
  }

  _recordHistory(node) {
    if (!node) return;
    this.history.push({ speaker: node.speaker, text: node.text });
    if (this.history.length > 60) this.history.shift();
  }

  drawSpeakerPortrait(ctx, animTime, size = 256) {
    const n = this.currentNode;
    if (!n) return;
    const name = n.speaker || 'Guide';

    // Map node expr string to 14-expression FaceRig set
    const exprMap = {
      happy: 'laugh',
      smile: 'smile',
      grin: 'grin',
      smirk: 'smirk',
      angry: 'angry',
      scared: 'scared',
      worried: 'worried',
      sad: 'sad',
      surprised: 'surprised',
      determined: 'determined',
      embarrassed: 'embarrassed',
      calm: 'neutral',
      amused: 'smirk',
      cold: 'angry',
      enraged: 'angry',
      wounded: 'sad',
      thoughtful: 'worried',
      tragic: 'sad'
    };
    const forcedExpression = n.expr ? (exprMap[n.expr] || n.expr) : 'talking';

    // Demon King / General Malakor uses full painted DemonKing bust
    if (name.includes('Malakor') || name.includes('Demon King') || name.includes('Demon Lord')) {
      const demonKing = {
        id: 9999,
        name,
        species: 'DemonKing',
        isDemonKing: true,
        role: 'Ruler',
        alignment: 'harmful',
        mood: 'Scheming',
        state: 'Doing'
      };
      drawPortraitBust(ctx, demonKing, animTime, size, { forcedExpression, sunHoriz: -0.45, world: this.world });
      return;
    }

    // Match Hero or live NPC character by name or role
    let char = null;
    if (name === 'Hero' && this.world.hero?.character) {
      char = this.world.hero.character;
    } else {
      char = this.world.characters.find((c) => c.name === name || c.name.includes(name) || name.includes(c.name));
    }

    if (char) {
      drawPortraitBust(ctx, char, animTime, size, { forcedExpression, sunHoriz: -0.35, world: this.world });
      return;
    }

    // Fallback boss / dragon portrait (e.g. Ignis, Abyssal Wyrm)
    ctx.clearRect(0, 0, size, size);
    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#3b1526');
    bg.addColorStop(1, '#7c2d12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    const mKind = name.includes('Wyrm') || name.includes('Ignis') ? 'AbyssalDragon' : 'DemonGeneral';
    const def = MONSTERS[mKind];
    ctx.save();
    ctx.translate(size * 0.5, size * 0.90);
    ctx.scale(size / 76, size / 76);
    drawMonsterAnime(ctx, mKind, def, ((animTime * 4) | 0) & 1, 'left');
    ctx.restore();
  }
}
