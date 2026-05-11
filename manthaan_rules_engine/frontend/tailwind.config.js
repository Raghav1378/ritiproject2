/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'status-accept': '#dcfce7',
        'status-review': '#fef3c7',
        'status-reject': '#fee2e2',
        'status-funded': '#dbeafe',
      }
    },
  },
  plugins: [],
}