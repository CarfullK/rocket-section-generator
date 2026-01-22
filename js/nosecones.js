/**
 * Nose Cone Geometry Calculations
 * All dimensions in mm, all angles in radians internally
 */

const NoseCones = {
    /**
     * Generate points for a nose cone profile
     * @param {string} type - Profile type
     * @param {Object} params - Parameters for the profile
     * @param {number} numPoints - Number of points to generate
     * @returns {Array} Array of {x, y} points (x = axial, y = radial)
     */
    generateProfile(type, params, numPoints = 100) {
        const { length, diameter, kFactor, power, haackC, ogiveRadius, shoulderLength, wallThickness } = params;
        const radius = diameter / 2;

        const points = [];

        // Generate the outer profile
        for (let i = 0; i <= numPoints; i++) {
            const x = (i / numPoints) * length;
            const y = this.calculateRadius(type, x, length, radius, { kFactor, power, haackC, ogiveRadius });
            points.push({ x, y });
        }

        return points;
    },

    /**
     * Generate full cross-section including shoulder and wall thickness
     */
    generateCrossSection(type, params, numPoints = 100) {
        const { length, diameter, shoulderLength, wallThickness } = params;
        const radius = diameter / 2;

        // Outer profile
        const outerPoints = this.generateProfile(type, params, numPoints);

        // Add shoulder (if any)
        const fullOuter = [];
        if (shoulderLength > 0) {
            fullOuter.push({ x: length + shoulderLength, y: radius });
            fullOuter.push({ x: length, y: radius });
        }
        fullOuter.push(...outerPoints.reverse());

        // Inner profile (offset by wall thickness)
        const innerPoints = [];
        if (wallThickness > 0) {
            // Calculate inner profile
            for (let i = 0; i <= numPoints; i++) {
                const x = (i / numPoints) * length;
                const outerY = this.calculateRadius(type, x, length, radius, params);
                const innerY = Math.max(0, outerY - wallThickness);

                // Only add point if there's material
                if (outerY > wallThickness * 0.5) {
                    innerPoints.push({ x, y: innerY });
                }
            }

            // Inner shoulder
            if (shoulderLength > 0) {
                const innerRadius = radius - wallThickness;
                if (innerRadius > 0) {
                    innerPoints.push({ x: length, y: innerRadius });
                    innerPoints.push({ x: length + shoulderLength, y: innerRadius });
                }
            }
        }

        return {
            outer: fullOuter,
            inner: innerPoints,
            centerline: [{ x: 0, y: 0 }, { x: length + shoulderLength, y: 0 }]
        };
    },

    /**
     * Calculate radius at given axial position
     */
    calculateRadius(type, x, length, baseRadius, params = {}) {
        const L = length;
        const R = baseRadius;
        const xRatio = x / L;

        switch (type) {
            case 'conical':
                return R * xRatio;

            case 'ogive':
                // Tangent ogive
                const rho = (R * R + L * L) / (2 * R);
                return Math.sqrt(rho * rho - Math.pow(L - x, 2)) + R - rho;

            case 'secant-ogive': {
                // Secant ogive with adjustable radius
                const ogiveR = params.ogiveRadius || (R * R + L * L) / (2 * R);
                const alpha = Math.acos(Math.sqrt(ogiveR * ogiveR - L * L) / ogiveR) - Math.acos((Math.sqrt(ogiveR * ogiveR - L * L) + R) / ogiveR);
                if (x === 0) return 0;
                const y = Math.sqrt(ogiveR * ogiveR - Math.pow(L - x, 2)) - Math.sqrt(ogiveR * ogiveR - L * L);
                return Math.max(0, y);
            }

            case 'elliptical':
                return R * Math.sqrt(1 - Math.pow(1 - xRatio, 2));

            case 'parabolic': {
                // Parabolic with K factor (0 = cone, 0.5 = 1/2 parabola, 1 = full parabola)
                const K = params.kFactor !== undefined ? params.kFactor : 0.5;
                return R * ((2 * xRatio - K * xRatio * xRatio) / (2 - K));
            }

            case 'power': {
                // Power series: y = R * (x/L)^n
                const n = params.power !== undefined ? params.power : 0.5;
                return R * Math.pow(xRatio, n);
            }

            case 'haack': {
                // Haack series (LD-Haack): C = 1/3 for minimum drag
                const C = params.haackC !== undefined ? params.haackC : 1/3;
                const theta = Math.acos(1 - 2 * xRatio);
                return (R / Math.sqrt(Math.PI)) * Math.sqrt(theta - Math.sin(2 * theta) / 2 + C * Math.pow(Math.sin(theta), 3));
            }

            case 'vonkarman': {
                // Von Karman ogive (Haack with C = 0)
                const theta = Math.acos(1 - 2 * xRatio);
                return (R / Math.sqrt(Math.PI)) * Math.sqrt(theta - Math.sin(2 * theta) / 2);
            }

            default:
                return R * xRatio; // Default to conical
        }
    },

    /**
     * Get the name and description of a profile type
     */
    getProfileInfo(type) {
        const profiles = {
            'conical': {
                name: 'Conical',
                description: 'Simple cone shape, easy to manufacture'
            },
            'ogive': {
                name: 'Tangent Ogive',
                description: 'Circular arc tangent to body tube, good subsonic performance'
            },
            'secant-ogive': {
                name: 'Secant Ogive',
                description: 'Circular arc with adjustable radius'
            },
            'elliptical': {
                name: 'Elliptical',
                description: 'Ellipse section, smooth transition'
            },
            'parabolic': {
                name: 'Parabolic',
                description: 'Parabolic curve, K factor adjusts shape'
            },
            'power': {
                name: 'Power Series',
                description: 'y = R(x/L)^n, n<1 blunt, n>1 pointed'
            },
            'haack': {
                name: 'Haack Series (LD-Haack)',
                description: 'Minimum drag for given length/diameter'
            },
            'vonkarman': {
                name: 'Von Karman',
                description: 'Haack series with C=0, minimum wave drag'
            }
        };
        return profiles[type] || profiles['conical'];
    },

    /**
     * Calculate approximate surface area (for material estimation)
     */
    calculateSurfaceArea(type, params, numPoints = 100) {
        const points = this.generateProfile(type, params, numPoints);
        let area = 0;

        for (let i = 1; i < points.length; i++) {
            const dx = points[i].x - points[i-1].x;
            const dy = points[i].y - points[i-1].y;
            const dl = Math.sqrt(dx*dx + dy*dy);
            const avgRadius = (points[i].y + points[i-1].y) / 2;
            area += 2 * Math.PI * avgRadius * dl;
        }

        return area;
    },

    /**
     * Calculate volume (for weight estimation)
     */
    calculateVolume(type, params, numPoints = 100) {
        const points = this.generateProfile(type, params, numPoints);
        let volume = 0;

        // Use disk integration
        for (let i = 1; i < points.length; i++) {
            const dx = points[i].x - points[i-1].x;
            const avgRadius = (points[i].y + points[i-1].y) / 2;
            volume += Math.PI * avgRadius * avgRadius * dx;
        }

        return volume;
    }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NoseCones;
}
