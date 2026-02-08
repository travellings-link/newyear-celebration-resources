const express = require("express");
const crypto = require("crypto");
const { generateRandomString, generateRandomHex } = require("./utils");

const app = express();
const PORT = process.env.PORT || 6501;
const TIMEOUT = 3000;

const password = "@Travell1ngs114514";
const answer = "travellings{h3110_cRaM!Happ1_n3w_y3Ar!}";

const cramMap = new Map();

app.get("/cram", (req, res) => {
  const id = generateRandomString(8);
  let challenge = generateRandomHex(16);
  while(Array.from(cramMap.values()).includes(challenge)) {
    challenge = generateRandomHex(16);
  }
  cramMap.set(id, challenge);
  res.send({ id, challenge });

  setTimeout(() => {
    cramMap.delete(id);
  }, TIMEOUT);
});

app.post("/cram", (req, res) => {
  const { id, response } = req.query;
  const challenge = cramMap.get(id);
  if(!challenge) {
    return res.status(400).send({ error: "Unknown ID" });
  }
  if(response === crypto.createHash("sha256").update(challenge + password).digest("hex")) {
    cramMap.delete(id);
    return res.send({ success: true, answer });
  }
  res.send({ success: false });
});

app.get("/", (req, res) => {
  res.send("欢迎来到开往2026新年答题活动！本题请移步 /cram 进行挑战");
});

app.listen(PORT, () => {
  console.log(`Server is ready on port ${PORT} now.`);
});
