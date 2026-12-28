import assert from "node:assert/strict";
import test from "node:test";
import { matchCrop } from "../src/cropMatcher.js";

const names = {
  Tomato: ["TOMATO", "टमाटर", "தக்காளி", "tomto", "tamatar"],
  Onion: ["onion", "प्याज", "வெங்காயம்", "onoin", "vengayam"],
  Potato: ["potato", "आलू", "உருளைக்கிழங்கு", "potatto", "aloo"],
  Banana: ["banana", "केला", "வாழைப்பழம்", "bananna", "vazhaipazham"],
  Mango: ["mango", "आम", "மாம்பழம்", "mangoo", "aam"],
  Orange: ["orange", "संतरा", "ஆரஞ்சு", "oragne", "santra"],
  Carrot: ["carrot", "गाजर", "கேரட்", "carrott", "gaajar"],
  Brinjal: ["brinjal", "बैंगन", "கத்தரிக்காய்", "brinjel", "eggplant"],
};

for (const [crop, inputs] of Object.entries(names)) {
  test(crop, () => {
    for (const input of inputs) assert.equal(matchCrop(input), crop, input);
  });
}

test("script variations and unsupported names", () => {
  assert.equal(matchCrop("  टमाटार "), "Tomato");
  assert.equal(matchCrop("வெங்காயம"), "Onion");
  for (const input of ["", "p", "?!", "wheat", "spinach"]) assert.equal(matchCrop(input), null);
});
