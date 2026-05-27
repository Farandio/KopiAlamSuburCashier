/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#8B4513", // Coffee brown
        secondary: "#D2B48C", // Tan
        dark: "#1A1A1A",
      }
    },
  },
  plugins: [],
}
