import catalog from "./crops.json" with { type: "json" };
import { flowText } from "./flowText.js";

const aliases = {
  Tomato: ["tamatar", "thakkali", "tomatoes"],
  Onion: ["pyaaz", "pyaz", "प्याज़", "कांदा", "vengayam"],
  Potato: ["aloo", "aalu", "urulaikizhangu", "potatoes"],
  Banana: ["kela", "vazhaipazham", "vaazhaipazham"],
  Mango: ["aam", "maampazham", "mambazham", "mangoes"],
  Orange: ["santra", "santara", "ஆரஞ்சுப்பழம்", "aaranju"],
  Carrot: ["gajar", "gaajar", "kerat", "காரட்"],
  Brinjal: ["eggplant", "aubergine", "baingan", "kathirikai", "kathirikkai"],
};

function normalize(value) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s-]|\p{Join_Control}/gu, "");
}

function grams(word) {
  const padded = "^" + word + "$";
  const result = new Set();
  for (const length of [2, 3]) {
    for (let i = 0; i + length <= padded.length; i++) result.add(padded.slice(i, i + length));
  }
  return result;
}

const examples = Object.keys(catalog).flatMap(crop =>
  [crop, flowText[crop].hi, flowText[crop].ta, ...(aliases[crop] ?? [])].map(name => {
    const word = normalize(name);
    return { crop, word, grams: grams(word) };
  })
);
const frequency = new Map();
for (const example of examples) {
  for (const gram of example.grams) frequency.set(gram, (frequency.get(gram) ?? 0) + 1);
}

// Binary TF-IDF: each shared gram contributes its squared IDF to the cosine score.
function weight(gram) {
  return (1 + Math.log((1 + examples.length) / (1 + (frequency.get(gram) ?? 0)))) ** 2;
}

export function matchCrop(input) {
  const word = normalize(input);
  const exact = examples.find(example => example.word === word);
  if (exact) return exact.crop;
  if (word.length < 3 || word.length > 48 || !/^[\p{L}\p{M}]+$/u.test(word)) return null;

  // A swapped pair in a short name can break most of its character grams.
  const swappedMatches = new Set();
  for (let i = 1; i < word.length; i++) {
    const swapped = word.slice(0, i - 1) + word[i] + word[i - 1] + word.slice(i + 1);
    for (const example of examples) {
      if (example.word === swapped) swappedMatches.add(example.crop);
    }
  }
  if (swappedMatches.size === 1) return [...swappedMatches][0];

  const query = grams(word);
  const queryWeight = [...query].reduce((sum, gram) => sum + weight(gram), 0);
  const scores = new Map();
  for (const example of examples) {
    let shared = 0;
    let total = 0;
    for (const gram of example.grams) {
      const w = weight(gram);
      total += w;
      if (query.has(gram)) shared += w;
    }
    const score = shared / Math.sqrt(queryWeight * total);
    scores.set(example.crop, Math.max(scores.get(example.crop) ?? 0, score));
  }
  const [best, second] = [...scores].sort((a, b) => b[1] - a[1]);
  return best[1] >= 0.35 && best[1] - second[1] >= 0.10 ? best[0] : null;
}
