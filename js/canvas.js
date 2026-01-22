/**
 * Canvas Rendering Engine
 * Handles drawing, zoom, pan, and grid display
 */

class CanvasRenderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // View state
        this.zoom = 1;
        this.panX = 0;
        this.panY = 0;
        this.showGrid = true;
        this.showDimensions = true;

        // Dragging state (mouse)
        this.isDragging = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;

        // Touch state
        this.touchStartDistance = 0;
        this.touchStartZoom = 1;
        this.lastTouchX = 0;
        this.lastTouchY = 0;
        this.isTouching = false;

        // Colors
        this.colors = {
            background: '#0a0a1a',
            grid: '#1a1a3a',
            gridMajor: '#2a2a5a',
            profile: '#e94560',
            profileFill: 'rgba(233, 69, 96, 0.1)',
            inner: '#4ade80',
            innerFill: 'rgba(74, 222, 128, 0.1)',
            centerline: '#666',
            dimension: '#a0a0a0',
            axis: '#444'
        };

        // Units
        this.units = 'mm';
        this.pixelsPerUnit = 3; // Base scale: 3 pixels per mm

        this.setupCanvas();
        this.setupEventListeners();
    }

    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();

        // Set canvas size to match container
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;

        // Redraw if we have data
        if (this.currentData) {
            this.draw(this.currentData);
        }
    }

    setupEventListeners() {
        // Mouse wheel for zoom
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            const rect = this.canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Zoom towards mouse position
            this.panX = mouseX - (mouseX - this.panX) * zoomFactor;
            this.panY = mouseY - (mouseY - this.panY) * zoomFactor;
            this.zoom *= zoomFactor;
            this.zoom = Math.max(0.1, Math.min(10, this.zoom));

            this.draw(this.currentData);
            this.updateZoomDisplay();
        });

        // Mouse drag for pan
        this.canvas.addEventListener('mousedown', (e) => {
            this.isDragging = true;
            this.lastMouseX = e.clientX;
            this.lastMouseY = e.clientY;
            this.canvas.style.cursor = 'grabbing';
        });

        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Update coordinate display
            const worldCoords = this.screenToWorld(mouseX, mouseY);
            this.updateCoordinateDisplay(worldCoords.x, worldCoords.y);

            if (this.isDragging) {
                const dx = e.clientX - this.lastMouseX;
                const dy = e.clientY - this.lastMouseY;
                this.panX += dx;
                this.panY += dy;
                this.lastMouseX = e.clientX;
                this.lastMouseY = e.clientY;
                this.draw(this.currentData);
            }
        });

        this.canvas.addEventListener('mouseup', () => {
            this.isDragging = false;
            this.canvas.style.cursor = 'crosshair';
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.isDragging = false;
            this.canvas.style.cursor = 'crosshair';
        });

        // Touch events for mobile
        this.setupTouchEvents();
    }

    setupTouchEvents() {
        // Touch start
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();

            if (e.touches.length === 1) {
                // Single finger - pan
                this.isTouching = true;
                this.lastTouchX = e.touches[0].clientX;
                this.lastTouchY = e.touches[0].clientY;
            } else if (e.touches.length === 2) {
                // Two fingers - pinch zoom
                this.touchStartDistance = this.getTouchDistance(e.touches);
                this.touchStartZoom = this.zoom;

                // Also track center for panning while zooming
                const center = this.getTouchCenter(e.touches);
                this.lastTouchX = center.x;
                this.lastTouchY = center.y;
            }
        }, { passive: false });

        // Touch move
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();

            if (e.touches.length === 1 && this.isTouching) {
                // Single finger pan
                const touch = e.touches[0];
                const dx = touch.clientX - this.lastTouchX;
                const dy = touch.clientY - this.lastTouchY;

                this.panX += dx;
                this.panY += dy;

                this.lastTouchX = touch.clientX;
                this.lastTouchY = touch.clientY;

                this.draw(this.currentData);
            } else if (e.touches.length === 2) {
                // Pinch zoom
                const currentDistance = this.getTouchDistance(e.touches);
                const center = this.getTouchCenter(e.touches);
                const rect = this.canvas.getBoundingClientRect();

                // Calculate zoom
                const scale = currentDistance / this.touchStartDistance;
                const newZoom = this.touchStartZoom * scale;
                const clampedZoom = Math.max(0.1, Math.min(10, newZoom));

                // Zoom towards center of pinch
                const centerX = center.x - rect.left;
                const centerY = center.y - rect.top;

                const zoomFactor = clampedZoom / this.zoom;
                this.panX = centerX - (centerX - this.panX) * zoomFactor;
                this.panY = centerY - (centerY - this.panY) * zoomFactor;
                this.zoom = clampedZoom;

                // Also pan if center moves
                const dx = center.x - this.lastTouchX;
                const dy = center.y - this.lastTouchY;
                this.panX += dx;
                this.panY += dy;

                this.lastTouchX = center.x;
                this.lastTouchY = center.y;

                this.draw(this.currentData);
                this.updateZoomDisplay();
            }
        }, { passive: false });

        // Touch end
        this.canvas.addEventListener('touchend', (e) => {
            if (e.touches.length === 0) {
                this.isTouching = false;
            } else if (e.touches.length === 1) {
                // Switched from 2 fingers to 1
                this.lastTouchX = e.touches[0].clientX;
                this.lastTouchY = e.touches[0].clientY;
                this.isTouching = true;
            }
        });

        this.canvas.addEventListener('touchcancel', () => {
            this.isTouching = false;
        });
    }

    getTouchDistance(touches) {
        const dx = touches[0].clientX - touches[1].clientX;
        const dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    getTouchCenter(touches) {
        return {
            x: (touches[0].clientX + touches[1].clientX) / 2,
            y: (touches[0].clientY + touches[1].clientY) / 2
        };
    }

    // Coordinate transformation
    worldToScreen(x, y) {
        const scale = this.pixelsPerUnit * this.zoom;
        return {
            x: this.panX + x * scale,
            y: this.panY - y * scale // Flip Y for screen coordinates
        };
    }

    screenToWorld(sx, sy) {
        const scale = this.pixelsPerUnit * this.zoom;
        return {
            x: (sx - this.panX) / scale,
            y: -(sy - this.panY) / scale
        };
    }

    updateZoomDisplay() {
        const zoomPercent = document.getElementById('zoom-percent');
        if (zoomPercent) {
            zoomPercent.textContent = Math.round(this.zoom * 100);
        }
    }

    updateCoordinateDisplay(x, y) {
        const coordsEl = document.getElementById('mouse-coords');
        if (coordsEl) {
            const unit = this.units === 'mm' ? 'mm' : 'in';
            const factor = this.units === 'mm' ? 1 : 1/25.4;
            coordsEl.textContent = `X: ${(x * factor).toFixed(2)} ${unit}, Y: ${(y * factor).toFixed(2)} ${unit}`;
        }
    }

    setUnits(units) {
        this.units = units;
        if (this.currentData) {
            this.draw(this.currentData);
        }
    }

    // Drawing methods
    clear() {
        this.ctx.fillStyle = this.colors.background;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawGrid() {
        if (!this.showGrid) return;

        const ctx = this.ctx;
        const scale = this.pixelsPerUnit * this.zoom;

        // Determine grid spacing based on zoom
        let gridSpacing = 10; // mm
        if (this.zoom < 0.3) gridSpacing = 50;
        else if (this.zoom < 0.7) gridSpacing = 20;
        else if (this.zoom > 2) gridSpacing = 5;
        else if (this.zoom > 4) gridSpacing = 1;

        const majorEvery = 5; // Major line every 5 grid lines

        // Calculate visible world bounds
        const topLeft = this.screenToWorld(0, 0);
        const bottomRight = this.screenToWorld(this.canvas.width, this.canvas.height);

        const startX = Math.floor(topLeft.x / gridSpacing) * gridSpacing;
        const endX = Math.ceil(bottomRight.x / gridSpacing) * gridSpacing;
        const startY = Math.floor(bottomRight.y / gridSpacing) * gridSpacing;
        const endY = Math.ceil(topLeft.y / gridSpacing) * gridSpacing;

        ctx.lineWidth = 1;

        // Vertical lines
        for (let x = startX; x <= endX; x += gridSpacing) {
            const screenX = this.worldToScreen(x, 0).x;
            ctx.strokeStyle = (x % (gridSpacing * majorEvery) === 0) ? this.colors.gridMajor : this.colors.grid;
            ctx.beginPath();
            ctx.moveTo(screenX, 0);
            ctx.lineTo(screenX, this.canvas.height);
            ctx.stroke();
        }

        // Horizontal lines
        for (let y = startY; y <= endY; y += gridSpacing) {
            const screenY = this.worldToScreen(0, y).y;
            ctx.strokeStyle = (y % (gridSpacing * majorEvery) === 0) ? this.colors.gridMajor : this.colors.grid;
            ctx.beginPath();
            ctx.moveTo(0, screenY);
            ctx.lineTo(this.canvas.width, screenY);
            ctx.stroke();
        }

        // Draw axes
        ctx.strokeStyle = this.colors.axis;
        ctx.lineWidth = 2;

        // X axis (Y = 0)
        const axisY = this.worldToScreen(0, 0).y;
        if (axisY >= 0 && axisY <= this.canvas.height) {
            ctx.beginPath();
            ctx.moveTo(0, axisY);
            ctx.lineTo(this.canvas.width, axisY);
            ctx.stroke();
        }

        // Y axis (X = 0)
        const axisX = this.worldToScreen(0, 0).x;
        if (axisX >= 0 && axisX <= this.canvas.width) {
            ctx.beginPath();
            ctx.moveTo(axisX, 0);
            ctx.lineTo(axisX, this.canvas.height);
            ctx.stroke();
        }
    }

    drawProfile(points, color, fillColor, closed = true) {
        if (!points || points.length < 2) return;

        const ctx = this.ctx;

        ctx.beginPath();
        const start = this.worldToScreen(points[0].x, points[0].y);
        ctx.moveTo(start.x, start.y);

        for (let i = 1; i < points.length; i++) {
            const p = this.worldToScreen(points[i].x, points[i].y);
            ctx.lineTo(p.x, p.y);
        }

        if (closed) {
            ctx.closePath();
        }

        if (fillColor) {
            ctx.fillStyle = fillColor;
            ctx.fill();
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    drawCenterline(points) {
        if (!points || points.length < 2) return;

        const ctx = this.ctx;
        ctx.strokeStyle = this.colors.centerline;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);

        ctx.beginPath();
        const start = this.worldToScreen(points[0].x, points[0].y);
        ctx.moveTo(start.x, start.y);

        for (let i = 1; i < points.length; i++) {
            const p = this.worldToScreen(points[i].x, points[i].y);
            ctx.lineTo(p.x, p.y);
        }

        ctx.stroke();
        ctx.setLineDash([]);
    }

    drawDimension(x1, y1, x2, y2, offset, label) {
        if (!this.showDimensions) return;

        const ctx = this.ctx;
        const p1 = this.worldToScreen(x1, y1);
        const p2 = this.worldToScreen(x2, y2);

        // Calculate perpendicular offset
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const nx = -dy / len * offset;
        const ny = dx / len * offset;

        ctx.strokeStyle = this.colors.dimension;
        ctx.fillStyle = this.colors.dimension;
        ctx.lineWidth = 1;
        ctx.font = '12px sans-serif';

        // Extension lines
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p1.x + nx, p1.y + ny);
        ctx.moveTo(p2.x, p2.y);
        ctx.lineTo(p2.x + nx, p2.y + ny);
        ctx.stroke();

        // Dimension line
        ctx.beginPath();
        ctx.moveTo(p1.x + nx * 0.8, p1.y + ny * 0.8);
        ctx.lineTo(p2.x + nx * 0.8, p2.y + ny * 0.8);
        ctx.stroke();

        // Arrowheads
        const arrowSize = 8;
        this.drawArrowhead(p1.x + nx * 0.8, p1.y + ny * 0.8, Math.atan2(dy, dx), arrowSize);
        this.drawArrowhead(p2.x + nx * 0.8, p2.y + ny * 0.8, Math.atan2(-dy, -dx), arrowSize);

        // Label
        const midX = (p1.x + p2.x) / 2 + nx * 0.8;
        const midY = (p1.y + p2.y) / 2 + ny * 0.8;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(label, midX, midY - 3);
    }

    drawArrowhead(x, y, angle, size) {
        const ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - size * Math.cos(angle - 0.3), y - size * Math.sin(angle - 0.3));
        ctx.lineTo(x - size * Math.cos(angle + 0.3), y - size * Math.sin(angle + 0.3));
        ctx.closePath();
        ctx.fill();
    }

    // Main draw method for nose cone
    drawNoseCone(crossSection, params) {
        this.currentData = { type: 'nosecone', crossSection, params };
        this.clear();
        this.drawGrid();

        const { outer, inner, centerline } = crossSection;

        // Draw mirrored (full rotation view)
        // Upper half
        this.drawProfile(outer, this.colors.profile, this.colors.profileFill, false);
        // Lower half (mirror)
        const lowerOuter = outer.map(p => ({ x: p.x, y: -p.y }));
        this.drawProfile(lowerOuter, this.colors.profile, this.colors.profileFill, false);

        if (inner && inner.length > 0) {
            this.drawProfile(inner, this.colors.inner, this.colors.innerFill, false);
            const lowerInner = inner.map(p => ({ x: p.x, y: -p.y }));
            this.drawProfile(lowerInner, this.colors.inner, this.colors.innerFill, false);
        }

        // Centerline
        this.drawCenterline(centerline);

        // Dimensions
        if (this.showDimensions) {
            const factor = this.units === 'mm' ? 1 : 1/25.4;
            const unit = this.units === 'mm' ? 'mm' : 'in';

            // Length dimension
            const totalLength = params.length + params.shoulderLength;
            this.drawDimension(0, 0, totalLength, 0, -(params.diameter/2 + 20),
                `${(totalLength * factor).toFixed(1)} ${unit}`);

            // Diameter dimension
            this.drawDimension(params.length, -params.diameter/2, params.length, params.diameter/2, 30,
                `Ø${(params.diameter * factor).toFixed(1)} ${unit}`);
        }
    }

    // Main draw method for fin planform
    drawFinPlanform(planform, params) {
        this.currentData = { type: 'fin-planform', planform, params };
        this.clear();
        this.drawGrid();

        this.drawProfile(planform, this.colors.profile, this.colors.profileFill, true);

        // Dimensions
        if (this.showDimensions) {
            const factor = this.units === 'mm' ? 1 : 1/25.4;
            const unit = this.units === 'mm' ? 'mm' : 'in';

            // Root chord
            this.drawDimension(0, 0, params.rootChord, 0, -20,
                `${(params.rootChord * factor).toFixed(1)} ${unit}`);

            // Span
            this.drawDimension(params.rootChord + 10, 0, params.rootChord + 10, params.span, 20,
                `${(params.span * factor).toFixed(1)} ${unit}`);
        }
    }

    // Main draw method for fin cross-section (airfoil)
    drawAirfoil(profile, chord, thickness) {
        this.currentData = { type: 'airfoil', profile, chord, thickness };
        this.clear();
        this.drawGrid();

        // Scale up for better visibility
        const scaledProfile = profile.all.map(p => ({ x: p.x, y: p.y }));
        this.drawProfile(scaledProfile, this.colors.profile, this.colors.profileFill, true);

        // Chord line
        this.drawCenterline([{ x: 0, y: 0 }, { x: chord, y: 0 }]);

        // Dimensions
        if (this.showDimensions) {
            const factor = this.units === 'mm' ? 1 : 1/25.4;
            const unit = this.units === 'mm' ? 'mm' : 'in';

            this.drawDimension(0, 0, chord, 0, -(thickness + 10),
                `${(chord * factor).toFixed(1)} ${unit}`);
        }
    }

    // Generic draw call
    draw(data) {
        if (!data) return;

        this.currentData = data;

        switch (data.type) {
            case 'nosecone':
                this.drawNoseCone(data.crossSection, data.params);
                break;
            case 'fin-planform':
                this.drawFinPlanform(data.planform, data.params);
                break;
            case 'airfoil':
                this.drawAirfoil(data.profile, data.chord, data.thickness);
                break;
        }
    }

    // View controls
    zoomIn() {
        this.zoom *= 1.2;
        this.zoom = Math.min(10, this.zoom);
        this.draw(this.currentData);
        this.updateZoomDisplay();
    }

    zoomOut() {
        this.zoom *= 0.8;
        this.zoom = Math.max(0.1, this.zoom);
        this.draw(this.currentData);
        this.updateZoomDisplay();
    }

    fitToView(bounds) {
        if (!bounds) {
            // Calculate bounds from current data
            if (!this.currentData) return;

            let points = [];
            if (this.currentData.type === 'nosecone') {
                points = this.currentData.crossSection.outer;
            } else if (this.currentData.type === 'fin-planform') {
                points = this.currentData.planform;
            } else if (this.currentData.type === 'airfoil') {
                points = this.currentData.profile.all;
            }

            if (points.length === 0) return;

            const xs = points.map(p => p.x);
            const ys = points.map(p => p.y);
            bounds = {
                minX: Math.min(...xs),
                maxX: Math.max(...xs),
                minY: Math.min(...ys),
                maxY: Math.max(...ys)
            };

            // For nose cone, mirror Y
            if (this.currentData.type === 'nosecone') {
                bounds.minY = -bounds.maxY;
            }
        }

        const padding = 50;
        const width = bounds.maxX - bounds.minX;
        const height = bounds.maxY - bounds.minY;

        const scaleX = (this.canvas.width - padding * 2) / (width * this.pixelsPerUnit);
        const scaleY = (this.canvas.height - padding * 2) / (height * this.pixelsPerUnit);

        this.zoom = Math.min(scaleX, scaleY);
        this.zoom = Math.max(0.1, Math.min(10, this.zoom));

        // Center the view
        const centerX = (bounds.minX + bounds.maxX) / 2;
        const centerY = (bounds.minY + bounds.maxY) / 2;

        this.panX = this.canvas.width / 2 - centerX * this.pixelsPerUnit * this.zoom;
        this.panY = this.canvas.height / 2 + centerY * this.pixelsPerUnit * this.zoom;

        this.draw(this.currentData);
        this.updateZoomDisplay();
    }

    toggleGrid() {
        this.showGrid = !this.showGrid;
        this.draw(this.currentData);
        return this.showGrid;
    }

    toggleDimensions() {
        this.showDimensions = !this.showDimensions;
        this.draw(this.currentData);
        return this.showDimensions;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CanvasRenderer;
}
