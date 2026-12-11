const example = document.getElementById("lean-example");
const proof = document.getElementById("lean-proof");
const actions = example.querySelector(".lean-actions");
const check = actions.querySelector("a");
const reset = actions.querySelector("button");

function updateProofLink() {
  check.href = "https://live.lean-lang.org/#code=" + encodeURIComponent(proof.value);
  reset.disabled = proof.value === proof.defaultValue;
}

proof.addEventListener("input", updateProofLink);
reset.addEventListener("click", () => {
  proof.value = proof.defaultValue;
  updateProofLink();
  proof.focus();
});
updateProofLink();
actions.hidden = false;

function revealExample() {
  if (location.hash === "#lean-example") example.open = true;
}
window.addEventListener("hashchange", revealExample);
revealExample();
