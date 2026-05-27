class AudioService {
    constructor() {
      // Create AudioContext only on first interaction to comply with browser autoplay policies
      this.audioCtx = null;
    }
  
    init() {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
    }
  
    // Suara "Pop" halus saat klik tombol / tambah item
    playPop() {
      this.init();
      if (!this.audioCtx) return;
      const t = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
  
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.1);
      
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.5, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
  
      osc.start(t);
      osc.stop(t + 0.1);
    }
  
    // Suara "Ting-Ting" (Cha-ching) saat transaksi sukses
    playSuccess() {
      this.init();
      if (!this.audioCtx) return;
      const t = this.audioCtx.currentTime;
      
      const playChime = (freq, startTime, duration) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
  
      playChime(880, t, 0.4);       // A5
      playChime(1108.73, t + 0.1, 0.6); // C#6
    }
  
    // Suara "Bzz" pelan saat ada error
    playError() {
      this.init();
      if (!this.audioCtx) return;
      const t = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
  
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, t);
      
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
  
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }
  
  export default new AudioService();
