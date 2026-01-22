/**
 * DXF Export
 * Exports profile as AutoCAD DXF format
 */

const DXFExport = {
    /**
     * Generate DXF header section
     */
    header(units = 'mm') {
        // Units: 4 = millimeters, 1 = inches
        const unitCode = units === 'mm' ? 4 : 1;

        return `0
SECTION
2
HEADER
9
$ACADVER
1
AC1014
9
$INSUNITS
70
${unitCode}
9
$MEASUREMENT
70
${units === 'mm' ? 1 : 0}
0
ENDSEC
`;
    },

    /**
     * Generate DXF tables section (minimal)
     */
    tables() {
        return `0
SECTION
2
TABLES
0
TABLE
2
LTYPE
70
1
0
LTYPE
2
CONTINUOUS
70
0
3
Solid line
72
65
73
0
40
0.0
0
ENDTAB
0
TABLE
2
LAYER
70
2
0
LAYER
2
0
70
0
62
7
6
CONTINUOUS
0
LAYER
2
PROFILE
70
0
62
1
6
CONTINUOUS
0
ENDTAB
0
ENDSEC
`;
    },

    /**
     * Generate polyline entity from points
     */
    polyline(points, layer = 'PROFILE', closed = true) {
        let dxf = `0
LWPOLYLINE
8
${layer}
90
${points.length}
70
${closed ? 1 : 0}
`;

        points.forEach(p => {
            dxf += `10
${p.x.toFixed(6)}
20
${p.y.toFixed(6)}
`;
        });

        return dxf;
    },

    /**
     * Generate line entity
     */
    line(x1, y1, x2, y2, layer = '0') {
        return `0
LINE
8
${layer}
10
${x1.toFixed(6)}
20
${y1.toFixed(6)}
11
${x2.toFixed(6)}
21
${y2.toFixed(6)}
`;
    },

    /**
     * Generate circle entity
     */
    circle(cx, cy, radius, layer = 'PROFILE') {
        return `0
CIRCLE
8
${layer}
10
${cx.toFixed(6)}
20
${cy.toFixed(6)}
40
${radius.toFixed(6)}
`;
    },

    /**
     * Generate DXF entities section
     */
    entities(content) {
        return `0
SECTION
2
ENTITIES
${content}0
ENDSEC
`;
    },

    /**
     * Generate DXF footer
     */
    footer() {
        return `0
EOF
`;
    },

    /**
     * Generate complete DXF from points
     */
    generate(points, options = {}) {
        const { units = 'mm', layer = 'PROFILE', closed = true } = options;

        const factor = units === 'inch' ? 1/25.4 : 1;
        const scaledPoints = points.map(p => ({
            x: p.x * factor,
            y: p.y * factor
        }));

        const entitiesContent = this.polyline(scaledPoints, layer, closed);

        return this.header(units) +
               this.tables() +
               this.entities(entitiesContent) +
               this.footer();
    },

    /**
     * Export nose cone with full detail
     */
    exportNoseCone(crossSection, params, options = {}) {
        const { outer, inner } = crossSection;
        const { units = 'mm' } = options;

        const factor = units === 'inch' ? 1/25.4 : 1;

        let entitiesContent = '';

        // Upper outer profile
        const outerScaled = outer.map(p => ({
            x: p.x * factor,
            y: p.y * factor
        }));
        entitiesContent += this.polyline(outerScaled, 'PROFILE', false);

        // Lower outer profile (mirrored)
        const lowerScaled = outer.map(p => ({
            x: p.x * factor,
            y: -p.y * factor
        }));
        entitiesContent += this.polyline(lowerScaled, 'PROFILE', false);

        // Connect ends to close the profile
        if (outer.length > 0) {
            const first = outer[0];
            const last = outer[outer.length - 1];

            // Connect at nose (tip)
            entitiesContent += this.line(
                first.x * factor, first.y * factor,
                first.x * factor, -first.y * factor,
                'PROFILE'
            );

            // Connect at base
            entitiesContent += this.line(
                last.x * factor, last.y * factor,
                last.x * factor, -last.y * factor,
                'PROFILE'
            );
        }

        // Inner profile (if hollow)
        if (inner && inner.length > 1) {
            const innerUpperScaled = inner.map(p => ({
                x: p.x * factor,
                y: p.y * factor
            }));
            entitiesContent += this.polyline(innerUpperScaled, '0', false);

            const innerLowerScaled = inner.map(p => ({
                x: p.x * factor,
                y: -p.y * factor
            }));
            entitiesContent += this.polyline(innerLowerScaled, '0', false);
        }

        // Centerline
        const totalLength = (params.length + params.shoulderLength) * factor;
        entitiesContent += this.line(0, 0, totalLength, 0, '0');

        return this.header(units) +
               this.tables() +
               this.entities(entitiesContent) +
               this.footer();
    },

    /**
     * Export fin planform
     */
    exportFin(planform, params, options = {}) {
        const { units = 'mm' } = options;
        const factor = units === 'inch' ? 1/25.4 : 1;

        const scaledPlanform = planform.map(p => ({
            x: p.x * factor,
            y: p.y * factor
        }));

        const entitiesContent = this.polyline(scaledPlanform, 'PROFILE', true);

        return this.header(units) +
               this.tables() +
               this.entities(entitiesContent) +
               this.footer();
    },

    /**
     * Export airfoil cross-section
     */
    exportAirfoil(profile, chord, thickness, options = {}) {
        const { units = 'mm' } = options;
        const factor = units === 'inch' ? 1/25.4 : 1;

        let entitiesContent = '';

        // Full airfoil outline
        const scaledProfile = profile.all.map(p => ({
            x: p.x * factor,
            y: p.y * factor
        }));
        entitiesContent += this.polyline(scaledProfile, 'PROFILE', true);

        // Chord line
        entitiesContent += this.line(0, 0, chord * factor, 0, '0');

        return this.header(units) +
               this.tables() +
               this.entities(entitiesContent) +
               this.footer();
    },

    /**
     * Download as file
     */
    download(content, filename = 'profile.dxf') {
        const blob = new Blob([content], { type: 'application/dxf' });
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
    module.exports = DXFExport;
}
