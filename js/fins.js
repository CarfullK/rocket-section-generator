/**
 * Fin Planform Geometry Calculations
 * Generates 2D fin outlines for various planform shapes
 */

const Fins = {
    /**
     * Generate fin planform outline
     * @param {string} type - Planform type
     * @param {Object} params - Fin parameters
     * @returns {Array} Array of {x, y} points defining the outline
     */
    generatePlanform(type, params) {
        const { rootChord, tipChord, span, sweepAngle } = params;

        switch (type) {
            case 'trapezoidal':
                return this.trapezoidal(rootChord, tipChord, span, sweepAngle);
            case 'clipped-delta':
                return this.clippedDelta(rootChord, tipChord, span, sweepAngle);
            case 'rectangular':
                return this.rectangular(rootChord, span);
            case 'elliptical':
                return this.elliptical(rootChord, span);
            default:
                return this.trapezoidal(rootChord, tipChord, span, sweepAngle);
        }
    },

    /**
     * Trapezoidal fin
     * Standard swept fin with root chord, tip chord, span, and sweep
     */
    trapezoidal(rootChord, tipChord, span, sweepAngle) {
        // Sweep angle in degrees, convert to offset
        const sweepOffset = span * Math.tan(sweepAngle * Math.PI / 180);

        return [
            { x: 0, y: 0 },                              // Root leading edge
            { x: rootChord, y: 0 },                       // Root trailing edge
            { x: sweepOffset + tipChord, y: span },       // Tip trailing edge
            { x: sweepOffset, y: span },                  // Tip leading edge
            { x: 0, y: 0 }                               // Close the shape
        ];
    },

    /**
     * Clipped delta (delta with tip cut off)
     */
    clippedDelta(rootChord, tipChord, span, sweepAngle) {
        // For clipped delta, sweep is typically more aggressive
        const sweepOffset = span * Math.tan(sweepAngle * Math.PI / 180);

        // Trailing edge sweeps back
        const teOffset = sweepOffset * 0.3; // Less sweep on trailing edge

        return [
            { x: 0, y: 0 },
            { x: rootChord, y: 0 },
            { x: teOffset + tipChord, y: span },
            { x: sweepOffset, y: span },
            { x: 0, y: 0 }
        ];
    },

    /**
     * Rectangular fin (no sweep, no taper)
     */
    rectangular(rootChord, span) {
        return [
            { x: 0, y: 0 },
            { x: rootChord, y: 0 },
            { x: rootChord, y: span },
            { x: 0, y: span },
            { x: 0, y: 0 }
        ];
    },

    /**
     * Elliptical fin
     */
    elliptical(rootChord, span, numPoints = 50) {
        const points = [];
        const a = rootChord / 2; // Semi-major axis (chord direction)
        const b = span;          // Semi-minor axis (span direction)

        // Generate half ellipse (from trailing edge, around tip, to leading edge)
        for (let i = 0; i <= numPoints; i++) {
            const angle = Math.PI * (i / numPoints); // 0 to PI
            const x = a + a * Math.cos(angle);       // rootChord to 0
            const y = b * Math.sin(angle);           // 0 to span to 0
            points.push({ x, y });
        }

        // Close the shape along root
        points.push({ x: rootChord, y: 0 });

        return points;
    },

    /**
     * Calculate fin area
     */
    calculateArea(type, params) {
        const { rootChord, tipChord, span, sweepAngle } = params;

        switch (type) {
            case 'trapezoidal':
            case 'clipped-delta':
                // Trapezoid area formula
                return ((rootChord + tipChord) / 2) * span;

            case 'rectangular':
                return rootChord * span;

            case 'elliptical':
                // Quarter ellipse area (half of the full fin)
                return (Math.PI * rootChord * span) / 4;

            default:
                return ((rootChord + tipChord) / 2) * span;
        }
    },

    /**
     * Calculate aspect ratio
     */
    calculateAspectRatio(type, params) {
        const area = this.calculateArea(type, params);
        const span = params.span;
        return (span * span) / area;
    },

    /**
     * Calculate mean aerodynamic chord (MAC)
     */
    calculateMAC(type, params) {
        const { rootChord, tipChord, span } = params;

        if (type === 'rectangular') {
            return rootChord;
        }

        if (type === 'elliptical') {
            return (4 * rootChord) / (3 * Math.PI);
        }

        // For trapezoidal fins
        const taper = tipChord / rootChord;
        return (2/3) * rootChord * ((1 + taper + taper*taper) / (1 + taper));
    },

    /**
     * Get the points along leading edge and trailing edge
     * Useful for generating cross-sections at different span positions
     */
    getEdges(type, params, numStations = 10) {
        const planform = this.generatePlanform(type, params);
        const { span } = params;

        const stations = [];

        for (let i = 0; i <= numStations; i++) {
            const y = (i / numStations) * span;

            // Find leading and trailing edge x at this span position
            let leadingX = 0;
            let trailingX = params.rootChord;

            // Interpolate based on planform type
            if (type === 'rectangular') {
                leadingX = 0;
                trailingX = params.rootChord;
            } else if (type === 'elliptical') {
                const t = y / span;
                const ellipseWidth = params.rootChord * Math.sqrt(1 - t * t);
                leadingX = (params.rootChord - ellipseWidth) / 2;
                trailingX = leadingX + ellipseWidth;
            } else {
                // Trapezoidal/clipped delta - linear interpolation
                const t = y / span;
                const sweepOffset = span * Math.tan(params.sweepAngle * Math.PI / 180);
                leadingX = sweepOffset * t;
                const localChord = params.rootChord + (params.tipChord - params.rootChord) * t;
                trailingX = leadingX + localChord;
            }

            stations.push({
                spanPosition: y,
                leadingEdge: leadingX,
                trailingEdge: trailingX,
                chord: trailingX - leadingX
            });
        }

        return stations;
    },

    /**
     * Get planform info
     */
    getPlanformInfo(type) {
        const info = {
            'trapezoidal': {
                name: 'Trapezoidal',
                description: 'Standard swept fin, most common'
            },
            'clipped-delta': {
                name: 'Clipped Delta',
                description: 'Delta shape with clipped tip'
            },
            'rectangular': {
                name: 'Rectangular',
                description: 'No sweep or taper, simple to build'
            },
            'elliptical': {
                name: 'Elliptical',
                description: 'Theoretically optimal lift distribution'
            }
        };
        return info[type] || info['trapezoidal'];
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Fins;
}
