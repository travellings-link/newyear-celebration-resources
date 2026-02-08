const crypto = require("crypto");

function getRandom(min, max) {
  return Math.floor(Math.random() * (max - min + 1) + min);
}

function generateRandomString(length) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for(let i = 0; i < length; i++) {
    result += chars[getRandom(0, chars.length - 1)];
  }
  return result;
}

function generateRandomHex(byteLength) {
  if(byteLength <= 0) {
    throw new Error("The byte length should be larger than zero.");
  }

  const randBytes = crypto.randomBytes(byteLength);
  
  let result = "";
  for(let i = 0; i < randBytes.length; i++) {
    result += randBytes[i].toString(16).padStart(2, "0");
  }
  return result;
}

module.exports = {
  getRandom,
  generateRandomString,
  generateRandomHex
};
