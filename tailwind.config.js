/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                md: {
                    primary: '#d0bcff',
                    onPrimary: '#381e72',
                    primaryContainer: '#4f378b',
                    onPrimaryContainer: '#eaddff',
                    surface: '#141218',
                    onSurface: '#e6e1e5',
                    surfaceContainer: '#211f26',
                    outline: '#938f99',

                    // Light Mode Overrides (Default is Dark in this design system, but we map 'md' to light/dark via CSS vars or just custom classes)
                    // Actually the demo used hardcoded classes like `bg-md-surface dark:bg-md-dark-surface`.
                    // Let's replicate the demo's system.

                    // Light
                    'surface': '#fdf8fd',
                    'surfaceContainer': '#f3edf3',
                    'onSurface': '#1c1b1f',
                    'outline': '#79747e',
                    'primary': '#6750a4',
                    'onPrimary': '#ffffff',
                    'primaryContainer': '#eaddff',
                    'onPrimaryContainer': '#21005d',
                    'onSurfaceVariant': '#49454f',

                    // Dark
                    'dark-surface': '#141218',
                    'dark-surfaceContainer': '#211f26',
                    'dark-onSurface': '#e6e1e5',
                    'dark-outline': '#938f99',
                    'dark-primary': '#d0bcff',
                    'dark-onPrimary': '#381e72',
                    'dark-primaryContainer': '#4f378b',
                    'dark-onPrimaryContainer': '#eaddff',
                    'dark-onSurfaceVariant': '#cac4d0',
                }
            },
            boxShadow: {
                'elevation-1': '0 1px 2px rgba(0,0,0,0.3), 0 1px 3px 1px rgba(0,0,0,0.15)',
                'elevation-2': '0 1px 2px rgba(0,0,0,0.3), 0 2px 6px 2px rgba(0,0,0,0.15)',
                'elevation-3': '0 4px 8px 3px rgba(0,0,0,0.15), 0 1px 3px rgba(0,0,0,0.3)',
            }
        },
    },
    plugins: [],
}
