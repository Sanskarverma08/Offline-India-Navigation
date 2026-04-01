/**
 * Canvas Map Renderer — India Edition
 * Draws real India geographic boundaries (coastline + state borders),
 * road network, and computed routes on an HTML canvas.
 * Fully offline — no external tile dependencies.
 */

export class MapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.graph = null;
    this.bounds = null;
    this.indiaGeoJSON = null;
    this.highwayData = null;   // Real OSM highway polylines (motorway/trunk)
    this.secondaryData = null; // State highway polylines
    this.gpsPosition = null;   // Live GPS position {lat, lng}
    this.navInstruction = null; // Current turn-by-turn instruction
    this.speedKmh = 0;         // Current speed

    // Fixed India geographic bounds
    this.indiaBounds = {
      minLat: 6.5,
      maxLat: 36.0,
      minLng: 67.0,
      maxLng: 97.5,
    };

    // View state
    this.offsetX = 0;
    this.offsetY = 0;
    this.scale = 1;
    this.padding = 30;

    // Route to display
    this.routePath = null;
    this.startPoint = null;
    this.endPoint = null;

    // Landmarks to show
    this.landmarks = [];

    // Interaction
    this._isDragging = false;
    this._lastMouse = { x: 0, y: 0 };
    this._setupInteraction();
    this._setupResize();
  }

  /**
   * Set India boundary GeoJSON for rendering
   */
  setIndiaBoundary(geojson) {
    this.indiaGeoJSON = geojson;
    this.render();
  }

  /**
   * Set real highway polylines from OSM data
   */
  setHighways(data) {
    this.highwayData = data;
    this.render();
  }

  /**
   * Set the graph data for rendering
   */
  setGraph(graph) {
    this.graph = graph;
    this.bounds = this.indiaBounds;
    this._fitToView();
    this.render();
  }

  setLandmarks(landmarks) {
    this.landmarks = landmarks;
    this.render();
  }

  showRoute(pathNodeIds, startName, endName) {
    if (!this.graph) return;

    this.routePath = pathNodeIds.map((id) => {
      const node = this.graph.getNode(id);
      return { lat: node.lat, lng: node.lng };
    });

    if (pathNodeIds.length > 0) {
      const startNode = this.graph.getNode(pathNodeIds[0]);
      const endNode = this.graph.getNode(pathNodeIds[pathNodeIds.length - 1]);
      this.startPoint = { ...startNode, name: startName || 'Start' };
      this.endPoint = { ...endNode, name: endName || 'End' };
    }

    this._fitToRoute();
    this.render();
  }

  clearRoute() {
    this.routePath = null;
    this.startPoint = null;
    this.endPoint = null;
    this._fitToView();
    this.render();
  }

  setSecondaryRoads(data) {
    this.secondaryData = data;
    this.render();
  }

  setGPSPosition(lat, lng) {
    this.gpsPosition = { lat, lng };
    this.render();
  }

  setNavInstruction(instruction) {
    this.navInstruction = instruction;
    this.render();
  }

  setSpeed(kmh) {
    this.speedKmh = kmh;
  }

  // ============================================================
  // Main Render
  // ============================================================
  render() {
    const { canvas, ctx } = this;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    // Dark ocean background
    ctx.fillStyle = '#060610';
    ctx.fillRect(0, 0, w, h);

    // Draw India boundaries (land mass)
    if (this.indiaGeoJSON) {
      this._drawIndiaBoundary();
    }

    // Draw secondary/state highways
    if (this.secondaryData) {
      this._drawSecondaryRoads();
    }

    // Draw real highways from OSM
    if (this.highwayData) {
      this._drawHighways();
    }

    if (!this.graph) {
      this._drawPlaceholder(w, h);
      return;
    }

    // Draw city dots
    this._drawCities();

    // Draw route
    if (this.routePath) {
      this._drawRoute();
    }

    // Draw start/end markers
    if (this.startPoint) this._drawMarker(this.startPoint, '#00e676', 'S');
    if (this.endPoint) this._drawMarker(this.endPoint, '#ff5252', 'D');

    // Draw live GPS dot
    if (this.gpsPosition) {
      this._drawGPSDot();
    }

    // Draw navigation instruction overlay
    if (this.navInstruction) {
      this._drawNavOverlay(w, h);
    }
  }

  // ============================================================
  // Coordinate transform
  // ============================================================
  _geoToScreen(lat, lng) {
    const b = this.indiaBounds;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const p = this.padding;

    const x =
      ((lng - b.minLng) / (b.maxLng - b.minLng)) * (w - 2 * p) * this.scale +
      p +
      this.offsetX;
    const y =
      ((b.maxLat - lat) / (b.maxLat - b.minLat)) * (h - 2 * p) * this.scale +
      p +
      this.offsetY;

    return { x, y };
  }

  // ============================================================
  // Draw India geographic boundaries (real coastline + state borders)
  // ============================================================
  _drawIndiaBoundary() {
    const { ctx, indiaGeoJSON } = this;

    for (const feature of indiaGeoJSON.features) {
      const geom = feature.geometry;
      const stateName = feature.properties.name || '';

      if (geom.type === 'Polygon') {
        this._drawPolygon(geom.coordinates, stateName);
      } else if (geom.type === 'MultiPolygon') {
        for (const polygon of geom.coordinates) {
          this._drawPolygon(polygon, stateName);
        }
      }
    }
  }

  _drawPolygon(coordRings, stateName) {
    const { ctx } = this;

    for (let r = 0; r < coordRings.length; r++) {
      const ring = coordRings[r];
      if (ring.length < 3) continue;

      ctx.beginPath();
      const first = this._geoToScreen(ring[0][1], ring[0][0]);
      ctx.moveTo(first.x, first.y);

      for (let i = 1; i < ring.length; i++) {
        const pt = this._geoToScreen(ring[i][1], ring[i][0]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      if (r === 0) {
        // Land fill — dark subtle green tint
        ctx.fillStyle = 'rgba(15, 25, 20, 0.9)';
        ctx.fill();

        // Coastline border — bright cyan
        ctx.strokeStyle = 'rgba(0, 180, 220, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else {
        // Holes (water bodies within state)
        ctx.fillStyle = '#060610';
        ctx.fill();
      }
    }

    // State border outline
    if (coordRings[0] && coordRings[0].length > 3) {
      ctx.beginPath();
      const first = this._geoToScreen(coordRings[0][0][1], coordRings[0][0][0]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < coordRings[0].length; i++) {
        const pt = this._geoToScreen(coordRings[0][i][1], coordRings[0][i][0]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(60, 120, 160, 0.15)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
    }
  }

  // ============================================================
  // Draw real highways from OSM data
  // ============================================================
  _drawHighways() {
    const { ctx, highwayData } = this;
    if (!highwayData || !highwayData.roads) return;

    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const road of highwayData.roads) {
      const pts = road.g;
      if (pts.length < 2) continue;

      // Check if roughly visible (bounding box check)
      const first = this._geoToScreen(pts[0][1], pts[0][0]);
      const last = this._geoToScreen(pts[pts.length - 1][1], pts[pts.length - 1][0]);
      if (first.x < -100 && last.x < -100) continue;
      if (first.x > w + 100 && last.x > w + 100) continue;
      if (first.y < -100 && last.y < -100) continue;
      if (first.y > h + 100 && last.y > h + 100) continue;

      // Style by type: motorway = bright, trunk = medium
      if (road.t === 0) {
        ctx.strokeStyle = 'rgba(0, 200, 255, 0.35)';
        ctx.lineWidth = 1.5 * Math.min(this.scale, 2);
      } else {
        ctx.strokeStyle = 'rgba(40, 160, 200, 0.18)';
        ctx.lineWidth = 0.8 * Math.min(this.scale, 2);
      }

      ctx.beginPath();
      const start = this._geoToScreen(pts[0][1], pts[0][0]);
      ctx.moveTo(start.x, start.y);

      for (let i = 1; i < pts.length; i++) {
        const pt = this._geoToScreen(pts[i][1], pts[i][0]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  }

  // ============================================================
  // Draw cities / landmarks
  // ============================================================
  _drawCities() {
    const { ctx } = this;
    const w = this.canvas.clientWidth;
    const scale = this.scale;

    for (const lm of this.landmarks) {
      const pos = this._geoToScreen(lm.lat, lm.lng);

      // Skip if off-screen
      if (pos.x < -20 || pos.x > w + 20 || pos.y < -20 || pos.y > this.canvas.clientHeight + 20) continue;

      // Dot size based on whether it's visible at current zoom
      const dotR = scale > 1.5 ? 2.5 : 2;

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, dotR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(123, 97, 255, 0.5)';
      ctx.fill();

      // Only show labels at higher zoom or for major cities
      if (scale > 0.8) {
        ctx.font = `500 ${scale > 1.5 ? 9 : 7}px Inter, sans-serif`;
        ctx.fillStyle = 'rgba(200, 190, 255, 0.45)';
        ctx.textAlign = 'center';
        ctx.fillText(lm.name, pos.x, pos.y - 6);
      }
    }
  }

  // ============================================================
  // Draw route
  // ============================================================
  _drawRoute() {
    const { ctx, routePath } = this;
    if (!routePath || routePath.length < 2) return;

    // Outer glow
    ctx.shadowColor = 'rgba(0, 255, 204, 0.85)';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = '#00ffcc';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    const start = this._geoToScreen(routePath[0].lat, routePath[0].lng);
    ctx.moveTo(start.x, start.y);

    for (let i = 1; i < routePath.length; i++) {
      const pt = this._geoToScreen(routePath[i].lat, routePath[i].lng);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // Crisp inner line
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0, 230, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Animated dash overlay
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -(Date.now() / 50) % 20;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ============================================================
  // Draw marker (start / end point)
  // ============================================================
  _drawMarker(point, color, label) {
    const { ctx } = this;
    const pos = this._geoToScreen(point.lat, point.lng);

    // Outer glow
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 16, 0, Math.PI * 2);
    ctx.fillStyle = color + '22';
    ctx.fill();

    // Circle
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Letter
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.fillStyle = '#0a0a14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pos.x, pos.y);

    // Name label
    ctx.font = '600 11px Inter, sans-serif';
    ctx.fillStyle = color;
    ctx.textBaseline = 'bottom';
    ctx.fillText(point.name, pos.x, pos.y - 20);
  }

  // ============================================================
  // Placeholder
  // ============================================================
  _drawPlaceholder(w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(100, 200, 255, 0.15)';
    ctx.font = '500 14px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Loading India map…', w / 2, h / 2);
  }

  // ============================================================
  // View fitting
  // ============================================================
  _fitToView() {
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
  }

  _fitToRoute() {
    if (!this.routePath || this.routePath.length === 0) return;

    let minLat = Infinity, maxLat = -Infinity;
    let minLng = Infinity, maxLng = -Infinity;

    for (const p of this.routePath) {
      minLat = Math.min(minLat, p.lat);
      maxLat = Math.max(maxLat, p.lat);
      minLng = Math.min(minLng, p.lng);
      maxLng = Math.max(maxLng, p.lng);
    }

    const latPad = (maxLat - minLat) * 0.4 || 1;
    const lngPad = (maxLng - minLng) * 0.4 || 1;
    minLat -= latPad;
    maxLat += latPad;
    minLng -= lngPad;
    maxLng += lngPad;

    const b = this.indiaBounds;
    const w = this.canvas.clientWidth - 2 * this.padding;
    const h = this.canvas.clientHeight - 2 * this.padding;

    const gW = b.maxLng - b.minLng;
    const gH = b.maxLat - b.minLat;
    const rW = maxLng - minLng;
    const rH = maxLat - minLat;

    this.scale = Math.min(gW / rW, gH / rH) * 0.85;
    this.scale = Math.min(this.scale, 4);

    const rCLng = (minLng + maxLng) / 2;
    const rCLat = (minLat + maxLat) / 2;
    const gCLng = (b.minLng + b.maxLng) / 2;
    const gCLat = (b.minLat + b.maxLat) / 2;

    this.offsetX = -(rCLng - gCLng) / gW * w * this.scale;
    this.offsetY = (rCLat - gCLat) / gH * h * this.scale;
  }

  // ============================================================
  // Draw secondary / state highways
  // ============================================================
  _drawSecondaryRoads() {
    const { ctx, secondaryData } = this;
    if (!secondaryData || !secondaryData.highways) return;

    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    ctx.lineCap = 'round';

    ctx.strokeStyle = 'rgba(180, 140, 60, 0.08)';
    ctx.lineWidth = 0.5 * Math.min(this.scale, 2);

    for (const road of secondaryData.highways) {
      const pts = road.g;
      if (pts.length < 2) continue;

      const first = this._geoToScreen(pts[0][1], pts[0][0]);
      const last = this._geoToScreen(pts[pts.length - 1][1], pts[pts.length - 1][0]);
      if (first.x < -50 && last.x < -50) continue;
      if (first.x > w + 50 && last.x > w + 50) continue;
      if (first.y < -50 && last.y < -50) continue;
      if (first.y > h + 50 && last.y > h + 50) continue;

      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < pts.length; i++) {
        const pt = this._geoToScreen(pts[i][1], pts[i][0]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
  }

  // ============================================================
  // Draw pulsing GPS dot
  // ============================================================
  _drawGPSDot() {
    const { ctx, gpsPosition } = this;
    if (!gpsPosition) return;

    const pos = this._geoToScreen(gpsPosition.lat, gpsPosition.lng);
    const t = Date.now() / 1000;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3); // Pulsing animation

    // Outer pulse ring
    const ringR = 18 + pulse * 8;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(66, 133, 244, ${0.08 + pulse * 0.06})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(66, 133, 244, ${0.2 + pulse * 0.15})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accuracy circle (subtle)
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(66, 133, 244, 0.15)';
    ctx.fill();

    // Core blue dot
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#4285F4';
    ctx.fill();

    // White center
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // ============================================================
  // Draw navigation instruction overlay (HUD)
  // ============================================================
  _drawNavOverlay(w, h) {
    const { ctx, navInstruction } = this;
    if (!navInstruction) return;

    // Bottom-center navigation bar
    const barW = Math.min(500, w - 40);
    const barH = 60;
    const barX = (w - barW) / 2;
    const barY = h - barH - 15;

    // Glassmorphism background
    ctx.fillStyle = 'rgba(10, 15, 25, 0.85)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 12);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 200, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Turn icon
    const iconX = barX + 35;
    const iconY = barY + barH / 2;
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (navInstruction.type === 'turn-left') {
      ctx.fillStyle = '#00d4ff';
      ctx.fillText('↰', iconX, iconY);
    } else if (navInstruction.type === 'turn-right') {
      ctx.fillStyle = '#00d4ff';
      ctx.fillText('↱', iconX, iconY);
    } else if (navInstruction.type === 'arrive') {
      ctx.fillStyle = '#00e676';
      ctx.fillText('📍', iconX, iconY);
    } else {
      ctx.fillStyle = '#00d4ff';
      ctx.fillText('↑', iconX, iconY);
    }

    // Instruction text
    ctx.font = '500 12px Inter, sans-serif';
    ctx.fillStyle = '#e0e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxTextW = barW - 140;
    const text = navInstruction.text || '';
    ctx.fillText(text.length > 60 ? text.slice(0, 57) + '…' : text, barX + 65, barY + 22);

    // Step counter
    ctx.font = '400 10px Inter, sans-serif';
    ctx.fillStyle = '#7b8a9a';
    if (navInstruction.step && navInstruction.total) {
      ctx.fillText(`Step ${navInstruction.step} of ${navInstruction.total}`, barX + 65, barY + 42);
    }
  }

  // ============================================================
  // Interaction (pan + zoom)
  // ============================================================
  _setupInteraction() {
    this.canvas.addEventListener('mousedown', (e) => {
      this._isDragging = true;
      this._lastMouse = { x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (!this._isDragging) return;
      this.offsetX += e.clientX - this._lastMouse.x;
      this.offsetY += e.clientY - this._lastMouse.y;
      this._lastMouse = { x: e.clientX, y: e.clientY };
      this.render();
    });

    window.addEventListener('mouseup', () => {
      this._isDragging = false;
      this.canvas.style.cursor = 'grab';
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.88;
      this.scale *= zoomFactor;
      this.scale = Math.max(0.3, Math.min(6, this.scale));
      this.render();
    });
  }

  _setupResize() {
    const ro = new ResizeObserver(() => this.render());
    ro.observe(this.canvas);
  }

  startAnimation() {
    const animate = () => {
      if (this.routePath) {
        this.render();
      }
      this._animFrame = requestAnimationFrame(animate);
    };
    animate();
  }

  stopAnimation() {
    if (this._animFrame) cancelAnimationFrame(this._animFrame);
  }
}
