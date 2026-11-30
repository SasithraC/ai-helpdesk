/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f4ff",
          100: "#dbe4ff",
          200: "#bacaff",
          300: "#8ca7ff",
          400: "#5878ff",
          500: "#324bff",
          600: "#1e2ef6",
          700: "#161fd4",
          800: "#161fa8",
          900: "#172085",
        },
      },
    },
  },
  plugins: [],
};
