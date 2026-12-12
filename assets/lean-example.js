const example = document.getElementById("lean-example");
const theorem = document.getElementById("lean-theorem");
const proof = document.getElementById("lean-proof");
const verified = example.querySelector(".lean-verified");
const actions = example.querySelector(".lean-actions");
const check = actions.querySelector("a");
const imports = document.getElementById("lean-imports").textContent;

function updateProofLink() {
  const source = `${imports}\n\n${theorem.value} := ${proof.value}`;
  check.href = "https://live.lean-lang.org/#code=" + encodeURIComponent(source);
  const original = theorem.value === theorem.defaultValue && proof.value === proof.defaultValue;
  verified.hidden = !original;
}

theorem.addEventListener("input", updateProofLink);
proof.addEventListener("input", updateProofLink);
updateProofLink();
actions.hidden = false;

function revealExample() {
  if (location.hash === "#lean-example") example.open = true;
}
window.addEventListener("hashchange", revealExample);
revealExample();
