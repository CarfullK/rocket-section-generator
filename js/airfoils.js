/**
 * Airfoil Cross-Section Generators
 * Generates 2D airfoil profiles for fin cross-sections
 */

const Airfoils = {
    /**
     * Generate airfoil cross-section points
     * @param {string} type - Airfoil type
     * @param {number} chord - Chord length in mm
     * @param {number} thickness - Maximum thickness in mm
     * @param {number} numPoints - Points per surface (upper + lower)
     * @returns {Object} { upper: [], lower: [], all: [] }
     */
    generateProfile(type, chord, thickness, numPoints = 50) {
        switch (type) {
            case 'flat':
                return this.flatPlate(chord, thickness, numPoints);
            case 'beveled':
                return this.beveledPlate(chord, thickness, numPoints);
            case 'diamond':
                return this.diamond(chord, thickness, numPoints);
            case 'naca0006':
                return this.naca4Digit(chord, 0, 0, 6, numPoints);
            case 'naca0009':
                return this.naca4Digit(chord, 0, 0, 9, numPoints);
            case 'naca0012':
                return this.naca4Digit(chord, 0, 0, 12, numPoints);
            default:
                return this.flatPlate(chord, thickness, numPoints);
        }
    },

    /**
     * Flat plate with rounded leading edge
     */
    flatPlate(chord, thickness, numPoints) {
        const halfThick = thickness / 2;
        const upper = [];
        const lower = [];

        // Leading edge (small radius)
        const leRadius = halfThick;
        for (let i = 0; i <= 10; i++) {
            const angle = Math.PI / 2 + (Math.PI / 2) * (i / 10);
            upper.push({
                x: leRadius + leRadius * Math.cos(angle),
                y: leRadius * Math.sin(angle)
            });
        }

        // Flat section
        upper.push({ x: chord - halfThick, y: halfThick });

        // Trailing edge
        upper.push({ x: chord, y: 0 });

        // Lower surface (mirror)
        for (let i = upper.length - 2; i >= 0; i--) {
            lower.push({ x: upper[i].x, y: -upper[i].y });
        }

        return {
            upper,
            lower,
            all: [...upper, ...lower.slice(1)]
        };
    },

    /**
     * Beveled/Double wedge airfoil
     */
    beveledPlate(chord, thickness, numPoints) {
        const halfThick = thickness / 2;
        const maxThickPos = chord * 0.3; // Max thickness at 30% chord

        const upper = [
            { x: 0, y: 0 },
            { x: maxThickPos, y: halfThick },
            { x: chord, y: 0 }
        ];

        const lower = [
            { x: chord, y: 0 },
            { x: maxThickPos, y: -halfThick },
            { x: 0, y: 0 }
        ];

        return {
            upper,
            lower,
            all: [...upper, ...lower.slice(1, -1)]
        };
    },

    /**
     * Diamond (symmetric double wedge)
     */
    diamond(chord, thickness, numPoints) {
        const halfThick = thickness / 2;
        const midChord = chord / 2;

        const upper = [
            { x: 0, y: 0 },
            { x: midChord, y: halfThick },
            { x: chord, y: 0 }
        ];

        const lower = [
            { x: chord, y: 0 },
            { x: midChord, y: -halfThick },
            { x: 0, y: 0 }
        ];

        return {
            upper,
            lower,
            all: [...upper, ...lower.slice(1, -1)]
        };
    },

    /**
     * NACA 4-digit symmetric airfoil
     * @param {number} chord - Chord length
     * @param {number} m - Maximum camber (0 for symmetric)
     * @param {number} p - Position of max camber (0 for symmetric)
     * @param {number} t - Thickness as percentage of chord
     * @param {number} numPoints - Points per surface
     */
    naca4Digit(chord, m, p, t, numPoints) {
        const upper = [];
        const lower = [];

        // Thickness distribution (t is percentage, convert to fraction)
        const tFrac = t / 100;

        for (let i = 0; i <= numPoints; i++) {
            // Use cosine spacing for better leading edge resolution
            const beta = (i / numPoints) * Math.PI;
            const xc = (1 - Math.cos(beta)) / 2; // 0 to 1
            const x = xc * chord;

            // Thickness distribution
            const yt = (tFrac / 0.2) * chord * (
                0.2969 * Math.sqrt(xc) -
                0.1260 * xc -
                0.3516 * xc * xc +
                0.2843 * xc * xc * xc -
                0.1015 * xc * xc * xc * xc
            );

            // For symmetric airfoils (m=0, p=0)
            if (m === 0) {
                upper.push({ x, y: yt });
                lower.push({ x, y: -yt });
            } else {
                // Cambered airfoil
                let yc, dyc;
                const mFrac = m / 100;
                const pFrac = p / 10;

                if (xc < pFrac) {
                    yc = (mFrac / (pFrac * pFrac)) * (2 * pFrac * xc - xc * xc);
                    dyc = (2 * mFrac / (pFrac * pFrac)) * (pFrac - xc);
                } else {
                    yc = (mFrac / Math.pow(1 - pFrac, 2)) * (1 - 2 * pFrac + 2 * pFrac * xc - xc * xc);
                    dyc = (2 * mFrac / Math.pow(1 - pFrac, 2)) * (pFrac - xc);
                }

                const theta = Math.atan(dyc);
                upper.push({
                    x: x - yt * Math.sin(theta),
                    y: (yc + yt * Math.cos(theta)) * chord
                });
                lower.push({
                    x: x + yt * Math.sin(theta),
                    y: (yc - yt * Math.cos(theta)) * chord
                });
            }
        }

        // Combine for closed profile (TE -> upper -> LE -> lower -> TE)
        const all = [...upper, ...lower.reverse().slice(1)];

        return { upper, lower, all };
    },

    /**
     * Get airfoil info
     */
    getAirfoilInfo(type) {
        const info = {
            'flat': {
                name: 'Flat Plate',
                description: 'Simple flat plate with rounded leading edge'
            },
            'beveled': {
                name: 'Beveled (Double Wedge)',
                description: 'Wedge shape, good for supersonic'
            },
            'diamond': {
                name: 'Diamond',
                description: 'Symmetric diamond, max thickness at 50% chord'
            },
            'naca0006': {
                name: 'NACA 0006',
                description: 'Symmetric, 6% thickness'
            },
            'naca0009': {
                name: 'NACA 0009',
                description: 'Symmetric, 9% thickness'
            },
            'naca0012': {
                name: 'NACA 0012',
                description: 'Symmetric, 12% thickness'
            }
        };
        return info[type] || info['flat'];
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Airfoils;
}
