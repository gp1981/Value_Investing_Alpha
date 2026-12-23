/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          '"Noto Sans"',
          'Helvetica',
          'Arial',
          'sans-serif',
          '"Apple Color Emoji"',
          '"Segoe UI Emoji"',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          '"SF Mono"',
          'Menlo',
          'Consolas',
          '"Liberation Mono"',
          'monospace',
        ],
      },
      colors: {
        terminal: {
          bg: '#0a0c10',
          panel: '#10141a',
          card: '#161b22',
          border: '#232936',
          borderLight: '#323b4d',
          green: '#00e676',
          amber: '#ffab00',
          cyan: '#00e5ff',
          red: '#ff5252',
          text: '#e6edf3',
          muted: '#7d8590',
        }
      }
    },
  },
  plugins: [],
}
