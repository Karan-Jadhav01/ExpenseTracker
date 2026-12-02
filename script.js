/* Pointer spotlight for cards ------------------------------- */
const cards = document.querySelectorAll("[data-spotlight]");

cards.forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    card.style.setProperty("--mx", `${x}px`);
    card.style.setProperty("--my", `${y}px`);
  });

  card.addEventListener("pointerleave", () => {
    card.style.removeProperty("--mx");
    card.style.removeProperty("--my");
  });
});

/* Header gets a border once the page scrolls ----------------- */
const header = document.querySelector(".site-header");

const onScroll = () => {
  header.classList.toggle("is-scrolled", window.scrollY > 8);
};

window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* Current year ---------------------------------------------- */
document.querySelector("#year").textContent = new Date().getFullYear();
