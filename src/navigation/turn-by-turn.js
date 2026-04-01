/**
 * Turn-by-Turn Navigation Module
 *
 * Generates driving directions from a route path,
 * and announces them using the Web Speech API (offline TTS).
 */

export class TurnByTurnNav {
  constructor() {
    this.instructions = [];
    this.currentStep = 0;
    this.isActive = false;
    this.onInstructionChange = null; // callback(instruction, stepIndex, totalSteps)

    // Web Speech API for voice announcements
    this.synth = window.speechSynthesis;
    this.voiceEnabled = true;
    this._selectedVoice = null;
    this._loadVoice();
  }

  /**
   * Select the best offline English voice
   */
  _loadVoice() {
    const pickVoice = () => {
      const voices = this.synth.getVoices();
      // Prefer English India voices, then any English
      this._selectedVoice =
        voices.find(v => v.lang === 'en-IN') ||
        voices.find(v => v.lang.startsWith('en') && v.localService) ||
        voices.find(v => v.lang.startsWith('en')) ||
        voices[0] || null;
    };
    pickVoice();
    // Voices may load async
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = pickVoice;
    }
  }

  /**
   * Generate turn-by-turn instructions from a route path (array of {lat, lng} nodes)
   */
  generateInstructions(routeNodes, startName, endName) {
    this.instructions = [];
    this.currentStep = 0;

    if (!routeNodes || routeNodes.length < 2) return;

    // Step 1: Start
    this.instructions.push({
      type: 'start',
      text: `Start from ${startName}. Head towards ${endName}.`,
      lat: routeNodes[0].lat,
      lng: routeNodes[0].lng,
      distToNext: 0,
    });

    // Step 2-N: Analyze bearing changes at each node
    for (let i = 1; i < routeNodes.length - 1; i++) {
      const prev = routeNodes[i - 1];
      const curr = routeNodes[i];
      const next = routeNodes[i + 1];

      const bearingIn = this._bearing(prev.lat, prev.lng, curr.lat, curr.lng);
      const bearingOut = this._bearing(curr.lat, curr.lng, next.lat, next.lng);
      let turn = this._normalizeBearing(bearingOut - bearingIn);

      const dist = this._haversine(prev.lat, prev.lng, curr.lat, curr.lng);
      const roadName = curr.name || '';

      // Only generate instruction for significant turns (> 25°)
      if (Math.abs(turn) > 25) {
        const direction = this._turnDirection(turn);
        const distStr = this._formatDistance(dist);

        let text;
        if (roadName && roadName !== 'NH waypoint') {
          text = `In ${distStr}, ${direction} onto ${roadName}.`;
        } else {
          text = `In ${distStr}, ${direction}.`;
        }

        this.instructions.push({
          type: direction.includes('left') ? 'turn-left' : direction.includes('right') ? 'turn-right' : 'continue',
          text,
          lat: curr.lat,
          lng: curr.lng,
          distToNext: dist,
          turnAngle: turn,
        });
      }
    }

    // Last step: Arrival
    const lastNode = routeNodes[routeNodes.length - 1];
    const totalDist = this._totalDistance(routeNodes);
    this.instructions.push({
      type: 'arrive',
      text: `You have arrived at ${endName}. Total distance: ${this._formatDistance(totalDist)}.`,
      lat: lastNode.lat,
      lng: lastNode.lng,
      distToNext: 0,
    });

    // Limit to reasonable number (collapse very close turns)
    this.instructions = this._collapseCloseInstructions(this.instructions);

    this.isActive = true;
    this._notifyChange();
    return this.instructions;
  }

  /**
   * Advance to the nearest instruction based on current GPS position
   */
  updatePosition(lat, lng) {
    if (!this.isActive || this.instructions.length === 0) return;

    // Find closest instruction point
    let closestIdx = this.currentStep;
    let closestDist = Infinity;

    for (let i = this.currentStep; i < this.instructions.length; i++) {
      const inst = this.instructions[i];
      const d = this._haversine(lat, lng, inst.lat, inst.lng);
      if (d < closestDist) {
        closestDist = d;
        closestIdx = i;
      }
    }

    // If we're within 500m of a future step, advance to it
    if (closestIdx > this.currentStep && closestDist < 0.5) {
      this.currentStep = closestIdx;
      this._notifyChange();
      this._speak(this.instructions[this.currentStep].text);
    }
    // If within 2km of the next step, pre-announce it
    else if (this.currentStep + 1 < this.instructions.length) {
      const nextInst = this.instructions[this.currentStep + 1];
      const distToNext = this._haversine(lat, lng, nextInst.lat, nextInst.lng);
      if (distToNext < 2) {
        // Will be spoken as approaching
      }
    }
  }

  /**
   * Speak current instruction
   */
  speakCurrent() {
    if (this.instructions.length > 0 && this.currentStep < this.instructions.length) {
      this._speak(this.instructions[this.currentStep].text);
    }
  }

  /**
   * Get current instruction
   */
  getCurrentInstruction() {
    if (this.currentStep < this.instructions.length) {
      return {
        ...this.instructions[this.currentStep],
        step: this.currentStep + 1,
        total: this.instructions.length,
      };
    }
    return null;
  }

  /**
   * Get all instructions
   */
  getAllInstructions() {
    return this.instructions;
  }

  /**
   * Stop navigation
   */
  stop() {
    this.isActive = false;
    this.instructions = [];
    this.currentStep = 0;
    this.synth.cancel();
  }

  toggleVoice() {
    this.voiceEnabled = !this.voiceEnabled;
    return this.voiceEnabled;
  }

  // --- Private ---

  _speak(text) {
    if (!this.voiceEnabled || !this.synth) return;
    this.synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.95;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    if (this._selectedVoice) utter.voice = this._selectedVoice;
    this.synth.speak(utter);
  }

  _notifyChange() {
    if (this.onInstructionChange && this.currentStep < this.instructions.length) {
      this.onInstructionChange(
        this.instructions[this.currentStep],
        this.currentStep,
        this.instructions.length
      );
    }
  }

  _bearing(lat1, lng1, lat2, lng2) {
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const la1 = (lat1 * Math.PI) / 180;
    const la2 = (lat2 * Math.PI) / 180;
    const y = Math.sin(dLng) * Math.cos(la2);
    const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
    return (Math.atan2(y, x) * 180) / Math.PI;
  }

  _normalizeBearing(b) {
    while (b > 180) b -= 360;
    while (b < -180) b += 360;
    return b;
  }

  _turnDirection(angle) {
    if (angle > 135) return 'make a U-turn';
    if (angle > 60) return 'turn right';
    if (angle > 25) return 'bear right';
    if (angle < -135) return 'make a U-turn';
    if (angle < -60) return 'turn left';
    if (angle < -25) return 'bear left';
    return 'continue straight';
  }

  _haversine(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  _totalDistance(nodes) {
    let d = 0;
    for (let i = 1; i < nodes.length; i++) {
      d += this._haversine(nodes[i - 1].lat, nodes[i - 1].lng, nodes[i].lat, nodes[i].lng);
    }
    return d;
  }

  _formatDistance(km) {
    if (km < 1) return `${Math.round(km * 1000)} meters`;
    if (km < 10) return `${km.toFixed(1)} km`;
    return `${Math.round(km)} km`;
  }

  _collapseCloseInstructions(instructions) {
    if (instructions.length <= 4) return instructions;
    const result = [instructions[0]]; // keep start
    for (let i = 1; i < instructions.length - 1; i++) {
      const prev = result[result.length - 1];
      const curr = instructions[i];
      const dist = this._haversine(prev.lat, prev.lng, curr.lat, curr.lng);
      if (dist > 5) { // Only keep turns > 5km apart
        result.push(curr);
      }
    }
    result.push(instructions[instructions.length - 1]); // keep arrival
    return result;
  }
}
