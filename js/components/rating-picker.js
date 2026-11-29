export const ratingScores = Object.freeze(Array.from({ length: 10 }, (_, index) => index + 1));

const star = document.createElement('template');
star.innerHTML = `
  <label class="rating-picker__star">
    <input class="visually-hidden" type="radio" name="score">
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.7-4.6 6.5-.9L12 2.5Z"/>
    </svg>
  </label>
`;

export function initRatingPicker(group, selection, onChoose) {
  let chosenScore = null;
  let preview = null;

  const radios = ratingScores.map((score) => {
    const label = star.content.firstElementChild.cloneNode(true);
    const input = label.querySelector('input');
    input.value = score;
    input.setAttribute('aria-label', score + ' из 10');
    label.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      preview = score;
      drawStars();
    });
    group.append(label);
    return { score, label, input };
  });

  function drawStars() {
    const shownScore = preview ?? chosenScore;
    for (const { score, label } of radios) {
      label.classList.toggle('is-filled', score <= (shownScore ?? 0));
    }
    selection.textContent = shownScore === null ? 'Выберите оценку от 1 до 10.' :
      (preview === null ? 'Выбрано: ' : 'Предпросмотр: ') + shownScore + ' из 10';
  }

  function setScore(score) {
    chosenScore = score;
    preview = null;
    for (const radio of radios) radio.input.checked = radio.score === score;
    drawStars();
  }

  group.addEventListener('pointerleave', () => {
    preview = null;
    drawStars();
  });
  group.addEventListener('change', (event) => {
    if (!event.target.matches('input[type="radio"]')) return;
    setScore(Number(event.target.value));
    onChoose?.(chosenScore);
  });
  drawStars();

  return {
    setScore,
    getScore: () => chosenScore,
    focus() {
      (radios.find(({ input }) => input.checked) ?? radios[0]).input.focus();
    },
  };
}
