/**
 * Coordinate List Export
 * Exports profile points as simple X,Y text format
 */

const CoordsExport = {
    /**
     * Export points to coordinate text format
     * @param {Array} points - Array of {x, y} points
     * @param {Object} options - Export options
     * @returns {string} Coordinate text
     */
    generate(points, options = {}) {
        const {
            units = 'mm',
            precision = 4,
            separator = '\t',
            includeHeader = true,
            includeIndex = false
        } = options;

        const factor = units === 'inch' ? 1/25.4 : 1;
        const lines = [];

        // Header
        if (includeHeader) {
            lines.push(`# Coordinate Export`);
            lines.push(`# Units: ${units}`);
            lines.push(`# Points: ${points.length}`);
            lines.push(`# Format: ${includeIndex ? 'Index' + separator : ''}X${separator}Y`);
            lines.push('#');
        }

        // Data
        points.forEach((p, i) => {
            const x = (p.x * factor).toFixed(precision);
            const y = (p.y * factor).toFixed(precision);

            if (includeIndex) {
                lines.push(`${i}${separator}${x}${separator}${y}`);
            } else {
                lines.push(`${x}${separator}${y}`);
            }
        });

        return lines.join('\n');
    },

    /**
     * Export nose cone profile
     */
    exportNoseCone(crossSection, params, options = {}) {
        const { outer, inner } = crossSection;
        const lines = [];

        lines.push(`# Nose Cone Profile Export`);
        lines.push(`# Length: ${params.length} mm`);
        lines.push(`# Diameter: ${params.diameter} mm`);
        lines.push(`# Shoulder: ${params.shoulderLength} mm`);
        lines.push(`# Wall Thickness: ${params.wallThickness} mm`);
        lines.push('#');
        lines.push('# OUTER PROFILE (for turning)');
        lines.push(this.generate(outer, { ...options, includeHeader: false }));

        if (inner && inner.length > 0) {
            lines.push('#');
            lines.push('# INNER PROFILE (for boring)');
            lines.push(this.generate(inner, { ...options, includeHeader: false }));
        }

        return lines.join('\n');
    },

    /**
     * Export fin planform
     */
    exportFin(planform, params, options = {}) {
        const lines = [];

        lines.push(`# Fin Planform Export`);
        lines.push(`# Root Chord: ${params.rootChord} mm`);
        lines.push(`# Tip Chord: ${params.tipChord} mm`);
        lines.push(`# Span: ${params.span} mm`);
        lines.push(`# Sweep Angle: ${params.sweepAngle} degrees`);
        lines.push('#');
        lines.push(this.generate(planform, { ...options, includeHeader: false }));

        return lines.join('\n');
    },

    /**
     * Export airfoil cross-section
     */
    exportAirfoil(profile, chord, thickness, options = {}) {
        const lines = [];

        lines.push(`# Airfoil Cross-Section Export`);
        lines.push(`# Chord: ${chord} mm`);
        lines.push(`# Thickness: ${thickness} mm`);
        lines.push('#');
        lines.push('# UPPER SURFACE');
        lines.push(this.generate(profile.upper, { ...options, includeHeader: false }));
        lines.push('#');
        lines.push('# LOWER SURFACE');
        lines.push(this.generate(profile.lower, { ...options, includeHeader: false }));

        return lines.join('\n');
    },

    /**
     * Download as file
     */
    download(content, filename = 'coordinates.txt') {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CoordsExport;
}
