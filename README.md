# Rocket Section Generator

A browser-based tool for designing model rocket nose cones and fins, with export capabilities for CNC lathe/milling machines.

## Features

### Nose Cone Profiles
- Conical
- Tangent Ogive
- Secant Ogive
- Elliptical
- Parabolic (with K factor)
- Power Series (with exponent)
- Haack Series (LD-Haack)
- Von Karman

### Fin Planforms
- Trapezoidal
- Clipped Delta
- Rectangular
- Elliptical

### Airfoil Cross-Sections
- Flat Plate
- Beveled (Double Wedge)
- Diamond
- NACA 0006, 0009, 0012

### Export Formats
- **Coordinates (TXT)** - Simple X,Y point list
- **SVG** - Vector graphics for laser cutting
- **DXF** - Import into CAD/CAM software
- **G-code** - Direct CNC lathe/mill input with facing and turning operations

## Usage

### Single File Version
Open `rocket-section-generator.html` in any modern browser. No server required.

### Development Version
Open `index.html` for the multi-file version with separate CSS and JS modules.

## Controls

- **Design Mode** - Switch between Nose Cone and Fin design
- **Units** - Toggle between millimeters and inches
- **Zoom/Pan** - Use toolbar buttons or mouse wheel; pinch-to-zoom on touch devices
- **Grid/Dimensions** - Toggle display overlays

## G-code Options
- Configurable feed rate and spindle speed
- Stock allowance for roughing
- Multiple roughing passes
- Optional facing operations

## Mobile Support
Works on phones and tablets with:
- Touch-friendly controls
- Pinch-to-zoom on canvas
- Slide-up control panel

## License
MIT License - Free for personal and commercial use.
