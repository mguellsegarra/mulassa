// Lay out the visible page first. A full book has over 600 images and used to hold the opening tap for 130 ms.
const PAGE = 12;

export function fillBook(list, found, entry) {
  let index = 0, frame;
  function append() {
    const next = found.slice(index, index + PAGE);
    list.insertAdjacentHTML('beforeend', next.map(entry).join(''));
    for (let i = index; i < index + next.length; i++) resize.observe(list.children[i].querySelector('div'));
    index += next.length;
    if (index < found.length) frame = requestAnimationFrame(append);
  }

  // Wrapped flex rows keep spare width. Trim the chip to its longest painted line when the text column changes width.
  const widths = new WeakMap();
  const resize = new ResizeObserver(entries => {
    const chips = [];
    for (const { target, contentRect } of entries) {
      if (!contentRect.width || widths.get(target) === contentRect.width) continue;
      widths.set(target, contentRect.width);
      const chip = target.querySelector('.alq-recipe-chip');
      chip.style.width = '';
      chips.push(chip);
    }
    const sizes = chips.map(chipWidth);
    chips.forEach((chip, i) => { if (sizes[i]) chip.style.width = sizes[i]; });
  });
  append();
  return () => { cancelAnimationFrame(frame); resize.disconnect(); };
}

function chipWidth(chip) {
  const box = chip.getBoundingClientRect();
  if (box.height <= 34) return; // one 22px ingredient and the chip's padding
  const range = document.createRange(), text = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
  let right = box.left, node;
  while ((node = text.nextNode())) {
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) right = Math.max(right, rect.right);
  }
  return `${Math.min(box.width, Math.ceil(right - box.left + parseFloat(getComputedStyle(chip).paddingRight)))}px`;
}
