import type { Config } from "tailwindcss";

const config: Config = {
    // Isso é vital para o botão Sun/Moon funcionar
    darkMode: 'class',
    content: [
        "./src/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {},
    },
    plugins: [],
};
export default config;