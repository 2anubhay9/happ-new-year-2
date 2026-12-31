// Everything personal lives here. Change the words, keep the commas.
const url = new URLSearchParams(location.search);

/** One line, no control characters, a sensible length. */
export const tidy = (text, max) =>
  [...(text || "").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim()].slice(0, max).join("");

export const story = {
  // Her name. Left empty, the gift asks for it. A link can carry it too: ?name=Ada
  name: tidy(url.get("name"), 40) || "",
  // Your name, under the letter. Left empty, there is no signature.
  from: "",
  year: "2027",
  // Put your pictures in public/photos with these names. Until then a small drawing stands in.
  photos: [
    { src: "photos/1.jpg", caption: "Your favorite smile", drawing: "heart" },
    { src: "photos/2.jpg", caption: "Our best memory", drawing: "lantern" },
    { src: "photos/3.jpg", caption: "Forever my favorite", drawing: "moon" },
  ],
  // The girl in the heart. Any web colour: change them until she looks like her.
  girl: { skin: "#d9966c", hair: "#4a2413", eyes: "#7a4522", coat: "#c4122b" },
  letter: [
    "May this new year bring you endless smiles, gentle mornings, and every dream your heart holds. Thank you for being my favorite part of every single day.",
    "Here's to another year of laughter, late-night talks, and making unforgettable memories together. I love you, always. ❤️",
  ],
};
