/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0F2D52",
        passgreen: "#0D9669",
        passbg: "#ECFDF5",
        warnamber: "#D97706",
        warnbg: "#FFFBEB",
        failred: "#DC2626",
        failbg: "#FEF2F2",
        appbg: "#F8FAFC",
        cardborder: "#E2E8F0",
      },
    },
  },
  plugins: [],
};
