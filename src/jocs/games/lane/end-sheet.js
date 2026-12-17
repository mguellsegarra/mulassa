// The end sheet's words: what she hit, the metres and this device's best.
import { NAMES } from './figures.js';
import { t } from './i18n.js';

export function fillEndSheet({ hit, m, raised, best }) {
  const $ = id => document.getElementById(id);
  $('end-menu').classList.toggle('shot', !!hit);
  $('end-hit').hidden = !hit;
  // «Has xocat contra» over the name, as Pop's culprit: who she saw (road.js: a Nan may be shown as an epic, epics.js)
  $('end-title').textContent = hit ? NAMES[hit.kind] ?? t(`figure.${hit.kind}`) : t('end.title');
  $('end-score').textContent = t('end.metres', { m });
  $('end-sub').textContent = raised ? t('end.newRecord') : t('end.best', { m: best });
  $('end-sub').classList.toggle('record', raised);
}
