// Sprout Design System tokens — same values as the DS block at the top of src/App.jsx.
// Phase 1 lifts that block out of App.jsx so both import this file.
export const DS = {
  colors: {
    kangkong50:"#f0faf0",kangkong100:"#d6f0d6",kangkong200:"#aadcaa",
    kangkong300:"#77c277",kangkong400:"#4aaa4a",kangkong500:"#2d8c2d",
    kangkong600:"#1f6e1f",kangkong700:"#165216",kangkong800:"#0e380e",
    kangkong900:"#082008",
    mushroom50:"#fafaf8",mushroom100:"#f2f1ed",mushroom200:"#e4e2da",
    mushroom300:"#ccc9bc",mushroom400:"#b0ac9c",mushroom500:"#928e7c",
    mushroom600:"#736f5e",mushroom700:"#565244",mushroom800:"#3a372e",
    mushroom900:"#201e18",mushroom950:"#111009",
    tomato500:"#e53e3e",tomato100:"#fed7d7",tomato600:"#c53030",
    mango50:"#fffff0",mango100:"#fefcbf",mango500:"#d69e2e",mango600:"#b7791f",mango700:"#975a16",
    carrot500:"#dd6b20",carrot100:"#feebc8",
    wintermelon500:"#2c7a7b",wintermelon100:"#e6fffa",wintermelon400:"#38b2ac",
    blueberry500:"#3182ce",blueberry100:"#ebf8ff",blueberry400:"#63b3ed",
    ubas500:"#805ad5",ubas100:"#faf5ff",ubas400:"#9f7aea",
    white:"#ffffff",gold:"#c8960c",
  },
  fonts:{ main:"Rubik, system-ui, sans-serif", mono:"Roboto Mono, monospace" },
  radius:{ sm:"6px", md:"10px", lg:"14px", xl:"18px", full:"9999px" },
  shadow:{
    sm:"0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)",
    md:"0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
    lg:"0 8px 24px rgba(0,0,0,0.10), 0 4px 8px rgba(0,0,0,0.04)",
    xl:"0 16px 48px rgba(0,0,0,0.12), 0 8px 16px rgba(0,0,0,0.06)",
  },
};
export const C = DS.colors;
export const FF = DS.fonts.main;
export const MONO = DS.fonts.mono;
