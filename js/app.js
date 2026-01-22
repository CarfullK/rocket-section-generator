/**
 * Main Application Controller
 * Wires together all modules and handles UI interactions
 */

class RocketSectionApp {
    constructor() {
        this.canvas = new CanvasRenderer('main-canvas');
        this.mode = 'nosecone'; // 'nosecone' or 'fin'
        this.units = 'mm';

        // Current parameters
        this.noseconeParams = {
            type: 'ogive',
            length: 100,
            diameter: 40,
            kFactor: 0.5,
            power: 0.5,
            haackC: 0.33,
            ogiveRadius: 200,
            shoulderLength: 20,
            wallThickness: 3
        };

        this.finParams = {
            planform: 'trapezoidal',
            rootChord: 80,
            tipChord: 40,
            span: 60,
            sweepAngle: 30,
            airfoil: 'naca0009',
            thickness: 3
        };

        this.exportParams = {
            points: 100,
            feedRate: 100,
            spindleSpeed: 1000,
            stockAllowance: 1,
            roughingPasses: 3,
            includeFacing: true
        };

        this.init();
    }

    init() {
        this.bindEvents();
        this.setupMobilePanel();
        this.updateUI();
        this.updateCanvas();

        // Initial fit to view after a short delay
        setTimeout(() => this.canvas.fitToView(), 100);

        // Handle orientation change
        window.addEventListener('orientationchange', () => {
            setTimeout(() => this.canvas.fitToView(), 200);
        });
    }

    setupMobilePanel() {
        const panelToggle = document.getElementById('panel-toggle');
        const controlPanel = document.querySelector('.control-panel');

        if (!panelToggle || !controlPanel) return;

        // Toggle panel on button click
        panelToggle.addEventListener('click', () => {
            controlPanel.classList.toggle('open');
            panelToggle.classList.toggle('active');
        });

        // Close panel when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth <= 768) {
                if (!controlPanel.contains(e.target) &&
                    !panelToggle.contains(e.target) &&
                    controlPanel.classList.contains('open')) {
                    controlPanel.classList.remove('open');
                    panelToggle.classList.remove('active');
                }
            }
        });

        // Close panel after export on mobile
        this.closeControlPanelOnExport = () => {
            if (window.innerWidth <= 768) {
                controlPanel.classList.remove('open');
                panelToggle.classList.remove('active');
            }
        };

        // Handle swipe down to close panel
        let touchStartY = 0;
        controlPanel.addEventListener('touchstart', (e) => {
            touchStartY = e.touches[0].clientY;
        }, { passive: true });

        controlPanel.addEventListener('touchmove', (e) => {
            const touchY = e.touches[0].clientY;
            const diff = touchY - touchStartY;

            // If swiping down significantly and panel is open
            if (diff > 50 && controlPanel.classList.contains('open')) {
                controlPanel.classList.remove('open');
                panelToggle.classList.remove('active');
            }
        }, { passive: true });
    }

    bindEvents() {
        // Mode tabs
        document.querySelectorAll('.mode-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
                this.mode = e.target.dataset.mode;
                this.updateUI();
                this.updateCanvas();
                setTimeout(() => this.canvas.fitToView(), 50);
            });
        });

        // Unit toggle
        document.querySelectorAll('input[name="units"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.units = e.target.value;
                this.canvas.setUnits(this.units);
                this.updateUnitLabels();
            });
        });

        // Nose cone controls
        this.bindNoseConeControls();

        // Fin controls
        this.bindFinControls();

        // Canvas toolbar
        document.getElementById('zoom-in').addEventListener('click', () => this.canvas.zoomIn());
        document.getElementById('zoom-out').addEventListener('click', () => this.canvas.zoomOut());
        document.getElementById('zoom-fit').addEventListener('click', () => this.canvas.fitToView());

        document.getElementById('toggle-grid').addEventListener('click', (e) => {
            const active = this.canvas.toggleGrid();
            e.target.classList.toggle('active', active);
        });

        document.getElementById('toggle-dims').addEventListener('click', (e) => {
            const active = this.canvas.toggleDimensions();
            e.target.classList.toggle('active', active);
        });

        // Export buttons
        document.getElementById('export-coords').addEventListener('click', () => this.exportCoords());
        document.getElementById('export-svg').addEventListener('click', () => this.exportSVG());
        document.getElementById('export-dxf').addEventListener('click', () => this.exportDXF());
        document.getElementById('export-gcode').addEventListener('click', () => this.toggleGCodeOptions());

        // G-code options
        this.bindGCodeControls();

        // Export points
        document.getElementById('export-points').addEventListener('change', (e) => {
            this.exportParams.points = parseInt(e.target.value) || 100;
        });
    }

    bindNoseConeControls() {
        // Profile type
        document.getElementById('nosecone-type').addEventListener('change', (e) => {
            this.noseconeParams.type = e.target.value;
            this.updateNoseConeShapeParams();
            this.updateCanvas();
        });

        // Length
        this.bindSlider('nc-length', (val) => {
            this.noseconeParams.length = val;
            this.updateCanvas();
        });

        // Diameter
        this.bindSlider('nc-diameter', (val) => {
            this.noseconeParams.diameter = val;
            this.updateCanvas();
        });

        // K Factor
        this.bindSlider('nc-k-factor', (val) => {
            this.noseconeParams.kFactor = val;
            this.updateCanvas();
        });

        // Power
        this.bindSlider('nc-power', (val) => {
            this.noseconeParams.power = val;
            this.updateCanvas();
        });

        // Haack C
        this.bindSlider('nc-haack-c', (val) => {
            this.noseconeParams.haackC = val;
            this.updateCanvas();
        });

        // Ogive Radius
        this.bindSlider('nc-ogive-radius', (val) => {
            this.noseconeParams.ogiveRadius = val;
            this.updateCanvas();
        });

        // Shoulder
        this.bindSlider('nc-shoulder', (val) => {
            this.noseconeParams.shoulderLength = val;
            this.updateCanvas();
        });

        // Wall thickness
        this.bindSlider('nc-wall', (val) => {
            this.noseconeParams.wallThickness = val;
            this.updateCanvas();
        });
    }

    bindFinControls() {
        // Planform type
        document.getElementById('fin-planform').addEventListener('change', (e) => {
            this.finParams.planform = e.target.value;
            this.updateFinShapeParams();
            this.updateCanvas();
        });

        // Root chord
        this.bindSlider('fin-root', (val) => {
            this.finParams.rootChord = val;
            this.updateCanvas();
        });

        // Tip chord
        this.bindSlider('fin-tip', (val) => {
            this.finParams.tipChord = val;
            this.updateCanvas();
        });

        // Span
        this.bindSlider('fin-span', (val) => {
            this.finParams.span = val;
            this.updateCanvas();
        });

        // Sweep angle
        this.bindSlider('fin-sweep', (val) => {
            this.finParams.sweepAngle = val;
            this.updateCanvas();
        });

        // Airfoil type
        document.getElementById('fin-airfoil').addEventListener('change', (e) => {
            this.finParams.airfoil = e.target.value;
            this.updateCanvas();
        });

        // Thickness
        this.bindSlider('fin-thickness', (val) => {
            this.finParams.thickness = val;
            this.updateCanvas();
        });
    }

    bindGCodeControls() {
        this.bindSlider('gcode-feedrate', (val) => {
            this.exportParams.feedRate = val;
        });

        this.bindSlider('gcode-spindle', (val) => {
            this.exportParams.spindleSpeed = val;
        });

        this.bindSlider('gcode-stock', (val) => {
            this.exportParams.stockAllowance = val;
        });

        document.getElementById('gcode-passes').addEventListener('change', (e) => {
            this.exportParams.roughingPasses = parseInt(e.target.value) || 3;
        });

        document.getElementById('gcode-facing').addEventListener('change', (e) => {
            this.exportParams.includeFacing = e.target.checked;
        });
    }

    bindSlider(id, callback) {
        const slider = document.getElementById(id);
        const valueSpan = document.getElementById(`${id}-val`);

        if (!slider) return;

        slider.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            if (valueSpan) valueSpan.textContent = val;
            callback(val);
        });
    }

    updateUI() {
        // Show/hide mode-specific controls
        const noseconeControls = document.getElementById('nosecone-controls');
        const finControls = document.getElementById('fin-controls');

        if (this.mode === 'nosecone') {
            noseconeControls.style.display = 'block';
            finControls.style.display = 'none';
        } else {
            noseconeControls.style.display = 'none';
            finControls.style.display = 'block';
        }

        this.updateNoseConeShapeParams();
        this.updateFinShapeParams();
        this.updateUnitLabels();
    }

    updateNoseConeShapeParams() {
        const type = this.noseconeParams.type;

        // Hide all shape-specific params
        document.getElementById('nc-k-factor-group').style.display = 'none';
        document.getElementById('nc-power-group').style.display = 'none';
        document.getElementById('nc-haack-c-group').style.display = 'none';
        document.getElementById('nc-ogive-radius-group').style.display = 'none';

        // Show relevant params
        switch (type) {
            case 'parabolic':
                document.getElementById('nc-k-factor-group').style.display = 'block';
                break;
            case 'power':
                document.getElementById('nc-power-group').style.display = 'block';
                break;
            case 'haack':
                document.getElementById('nc-haack-c-group').style.display = 'block';
                break;
            case 'secant-ogive':
                document.getElementById('nc-ogive-radius-group').style.display = 'block';
                break;
        }
    }

    updateFinShapeParams() {
        const planform = this.finParams.planform;

        // Show/hide tip chord and sweep based on planform
        const showTip = planform !== 'rectangular' && planform !== 'elliptical';
        const showSweep = planform !== 'rectangular' && planform !== 'elliptical';

        document.getElementById('fin-tip-group').style.display = showTip ? 'block' : 'none';
        document.getElementById('fin-sweep-group').style.display = showSweep ? 'block' : 'none';
    }

    updateUnitLabels() {
        const unitLabel = this.units === 'mm' ? 'mm' : 'in';
        document.querySelectorAll('.unit').forEach(el => {
            el.textContent = unitLabel;
        });
    }

    updateCanvas() {
        if (this.mode === 'nosecone') {
            const crossSection = NoseCones.generateCrossSection(
                this.noseconeParams.type,
                this.noseconeParams,
                this.exportParams.points
            );
            this.canvas.drawNoseCone(crossSection, this.noseconeParams);
        } else {
            const planform = Fins.generatePlanform(
                this.finParams.planform,
                this.finParams
            );
            this.canvas.drawFinPlanform(planform, this.finParams);
        }
    }

    toggleGCodeOptions() {
        const optionsEl = document.getElementById('gcode-options');
        const isVisible = optionsEl.style.display !== 'none';

        if (isVisible) {
            // Actually export
            this.exportGCode();
            optionsEl.style.display = 'none';
        } else {
            optionsEl.style.display = 'block';
        }
    }

    // Export methods
    exportCoords() {
        const options = { units: this.units };

        if (this.mode === 'nosecone') {
            const crossSection = NoseCones.generateCrossSection(
                this.noseconeParams.type,
                this.noseconeParams,
                this.exportParams.points
            );
            const content = CoordsExport.exportNoseCone(crossSection, this.noseconeParams, options);
            CoordsExport.download(content, `nosecone_${this.noseconeParams.type}_coords.txt`);
        } else {
            const planform = Fins.generatePlanform(this.finParams.planform, this.finParams);
            const content = CoordsExport.exportFin(planform, this.finParams, options);
            CoordsExport.download(content, `fin_${this.finParams.planform}_coords.txt`);
        }

        if (this.closeControlPanelOnExport) this.closeControlPanelOnExport();
    }

    exportSVG() {
        if (this.mode === 'nosecone') {
            const crossSection = NoseCones.generateCrossSection(
                this.noseconeParams.type,
                this.noseconeParams,
                this.exportParams.points
            );
            const content = SVGExport.exportNoseCone(crossSection, this.noseconeParams);
            SVGExport.download(content, `nosecone_${this.noseconeParams.type}.svg`);
        } else {
            const planform = Fins.generatePlanform(this.finParams.planform, this.finParams);
            const content = SVGExport.exportFin(planform, this.finParams);
            SVGExport.download(content, `fin_${this.finParams.planform}.svg`);
        }

        if (this.closeControlPanelOnExport) this.closeControlPanelOnExport();
    }

    exportDXF() {
        const options = { units: this.units };

        if (this.mode === 'nosecone') {
            const crossSection = NoseCones.generateCrossSection(
                this.noseconeParams.type,
                this.noseconeParams,
                this.exportParams.points
            );
            const content = DXFExport.exportNoseCone(crossSection, this.noseconeParams, options);
            DXFExport.download(content, `nosecone_${this.noseconeParams.type}.dxf`);
        } else {
            const planform = Fins.generatePlanform(this.finParams.planform, this.finParams);
            const content = DXFExport.exportFin(planform, this.finParams, options);
            DXFExport.download(content, `fin_${this.finParams.planform}.dxf`);
        }

        if (this.closeControlPanelOnExport) this.closeControlPanelOnExport();
    }

    exportGCode() {
        const options = {
            units: this.units,
            feedRate: this.exportParams.feedRate,
            spindleSpeed: this.exportParams.spindleSpeed,
            stockAllowance: this.exportParams.stockAllowance,
            roughingPasses: this.exportParams.roughingPasses,
            includeFacing: this.exportParams.includeFacing
        };

        if (this.mode === 'nosecone') {
            const crossSection = NoseCones.generateCrossSection(
                this.noseconeParams.type,
                this.noseconeParams,
                this.exportParams.points
            );
            const content = GCodeExport.exportNoseCone(crossSection, this.noseconeParams, options);
            GCodeExport.download(content, `nosecone_${this.noseconeParams.type}.nc`);
        } else {
            const planform = Fins.generatePlanform(this.finParams.planform, this.finParams);
            options.materialThickness = this.finParams.thickness;
            const content = GCodeExport.exportFin(planform, this.finParams, options);
            GCodeExport.download(content, `fin_${this.finParams.planform}.nc`);
        }

        // Hide options after export
        document.getElementById('gcode-options').style.display = 'none';

        if (this.closeControlPanelOnExport) this.closeControlPanelOnExport();
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new RocketSectionApp();
});
