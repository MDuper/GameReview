import { ratingScores } from './rating-picker.js';

export function initReviewForm(form, { onSave, onScoreChange } = {}) {
  const score = form.elements.namedItem('rating');
  const title = form.elements.namedItem('title');
  const text = form.elements.namedItem('text');
  const errorMessage = form.querySelector('[data-review-error]');
  const titleCounter = form.querySelector('[data-review-title-counter]');
  const textCounter = form.querySelector('[data-review-text-counter]');
  const invalidFields = new Map([['invalid-title', title], ['invalid-text', text], ['invalid-score', score]]);

  for (const value of ratingScores) score.add(new Option(value + ' из 10', value));

  function updateCounters() {
    titleCounter.textContent = [...title.value.trim()].length + ' из 100 · минимум 5';
    textCounter.textContent = [...text.value.trim()].length + ' из 2000 · минимум 30';
  }

  function clearError() {
    errorMessage.textContent = '';
    for (const field of invalidFields.values()) field.removeAttribute('aria-invalid');
  }

  function showError(message, field) {
    clearError();
    errorMessage.textContent = message;
    field?.setAttribute('aria-invalid', 'true');
    field?.focus();
  }

  for (const field of [title, text]) {
    field.addEventListener('input', () => {
      updateCounters();
      clearError();
    });
  }

  score.addEventListener('change', () => {
    clearError();
    onScoreChange?.(Number(score.value) || null);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const selected = Number(score.value);
    if (!ratingScores.includes(selected)) {
      showError('Выберите личную оценку от 1 до 10.', score);
      return;
    }

    try {
      onSave({ title: title.value, text: text.value, score: selected });
    } catch (error) {
      showError(error.message, invalidFields.get(error.code));
    }
  });

  updateCounters();

  return {
    setScore(value) {
      score.value = value ?? '';
      if (score.hasAttribute('aria-invalid')) clearError();
    },
    load(review) {
      title.value = review?.title ?? '';
      text.value = review?.text ?? '';
      if (review?.rating !== undefined) score.value = review.rating;
      clearError();
      updateCounters();
    },
  };
}
