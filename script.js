'use strict';

// Os links simples no HTML continuam úteis se o JavaScript estiver indisponível.
const whatsappNumber = '5521964541016';
const greeting = 'Olá, Rosane! Vim pelo seu site e gostaria de conversar sobre planos de saúde.';
function whatsappLink(message = greeting) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
$('#year').textContent = new Date().getFullYear();

const carriers = $$('.carrier');
for (const link of $$('a[href^="https://wa.me/"]')) {
  const message = link.matches('.carrier')
    ? `Olá, Rosane! Conheci seu site e gostaria de consultar as opções de planos da ${link.textContent.trim()} disponíveis para mim.`
    : link.dataset.message;
  link.href = whatsappLink(message);
}

// O dialog nativo mantém o foco no painel, aceita Escape e devolve o foco ao menu.
const menu = $('#menu');
const menuOpen = $('#menu-open');
const navigation = $('.navigation');
$('#mobile-links').append(navigation.cloneNode(true));
menuOpen.hidden = false;
document.documentElement.classList.add('ready');
menuOpen.addEventListener('click', () => {
  menu.showModal();
  menuOpen.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('close', () => menuOpen.setAttribute('aria-expanded', 'false'));
menu.addEventListener('click', event => {
  if (event.target.closest('a, #menu-close') || event.clientX < menu.getBoundingClientRect().left) {
    menu.close();
  }
});
matchMedia('(min-width: 1120px)').addEventListener('change', e => {
  if (e.matches && menu.open) menu.close();
});

const header = $('.header');
const navLinks = $$('.navigation a');
const sections = [...navigation.querySelectorAll('a')].map(a => $(a.hash))
  .sort((first, second) => first.offsetTop - second.offsetTop);
const mobileQuote = $('.mobile-quote');
const form = $('#quote');
const quoteSection = $('#cotacao');
const hero = $('.hero');
const closing = $('.closing');
let active, scheduled = false;

function updateNavigation() {
  scheduled = false;
  header.classList.toggle('scrolled', scrollY > 8);
  const line = header.offsetHeight + Math.min(150, innerHeight * .27);
  const current = sections.filter(section => section.getBoundingClientRect().top <= line).pop();
  if (active !== current) {
    active = current;
    for (const link of navLinks) {
      if (link.hash === '#' + active?.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  // O atalho ocupa o próprio cabeçalho, sem cobrir o conteúdo.
  const quoteBounds = quoteSection.getBoundingClientRect();
  mobileQuote.hidden = innerWidth >= 900 || innerHeight < 540 || hero.getBoundingClientRect().bottom > line
    || (quoteBounds.top < innerHeight && quoteBounds.bottom > 0)
    || closing.getBoundingClientRect().top < innerHeight;
}

function scheduleUpdate() {
  if (!scheduled) {
    scheduled = true;
    requestAnimationFrame(updateNavigation);
  }
}
window.addEventListener('scroll', scheduleUpdate, { passive: true });
window.addEventListener('resize', scheduleUpdate);
document.addEventListener('toggle', scheduleUpdate, true);

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('entering');
        observer.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -30px' });
  $$('.reveal').forEach(item => observer.observe(item));
}

// A cotação existe apenas nesta página. Não há armazenamento local nem pedidos à rede.
const steps = $$('#quote fieldset');
const last = steps.length - 1;
const progress = $('progress');
const back = $('.back');
const next = $('.next');
const send = $('#send');
const error = $('#error');
const people = $('#people');
const ages = $('#ages');
const city = $('#city');
const state = $('#state');
const operator = $('#operator');
const profileNames = {
  individual: 'Individual',
  familiar: 'Familiar',
  senior: 'Terceira idade',
  empresa: 'Empresarial ou MEI'
};
const ranges = ['0 a 18', '19 a 23', '24 a 28', '29 a 33', '34 a 38', '39 a 43', '44 a 48', '49 a 53', '54 a 58', '59 ou mais'];
const agesPerPage = 6;
const ageValues = new Map();
let currentStep = 0, agePage = 0, editing = false;

for (const carrier of carriers) operator.add(new Option(carrier.textContent.trim()));

function updateAges() {
  const total = people.validity.valid ? people.valueAsNumber : 0;
  agePage = Math.max(0, Math.min(agePage, Math.ceil(total / agesPerPage) - 1));
  const start = agePage * agesPerPage;
  ages.replaceChildren();
  for (let i = start; i < Math.min(total, start + agesPerPage); i++) {
    const field = document.createElement('label');
    field.textContent = `Pessoa ${i + 1}`;
    const select = document.createElement('select');
    select.add(new Option('Não informar', ''));
    ranges.forEach(range => select.add(new Option(range + ' anos', range)));
    select.value = ageValues.get(i) || '';
    select.addEventListener('change', () => ageValues.set(i, select.value));
    field.append(select);
    ages.append(field);
  }
  $('.age-pages').hidden = total <= agesPerPage;
  $('[data-page="-1"]').disabled = agePage === 0;
  $('[data-page="1"]').disabled = start + agesPerPage >= total;
  $('[data-change="-1"]').disabled = total <= 1;
  $('[data-change="1"]').disabled = total >= Number(people.max);
}

function describeAges() {
  const total = people.valueAsNumber;
  const selected = [...ageValues.entries()].filter(([i, value]) => i < total && value)
    .sort(([a], [b]) => a - b).map(([, value]) => value);
  if (!selected.length) return 'Não informadas';
  const groups = selected.length <= agesPerPage ? selected : ranges.map(range => {
    const quantity = selected.filter(value => value === range).length;
    return quantity && `${quantity} × ${range}`;
  }).filter(Boolean);
  const missing = total - selected.length;
  const note = missing ? ` (${missing} sem informação)` : '';
  return groups.map(age => age + ' anos').join(', ') + note;
}

function preference() {
  const value = form.elements.preference.value;
  if (value === 'operadora') return operator.value;
  return value === 'comparar' ? 'Comparar diferentes opções' : 'Trocar meu plano atual';
}

function updatePreference() {
  const wantsOperator = form.elements.preference.value === 'operadora';
  $('#operator-field').hidden = !wantsOperator;
  operator.required = wantsOperator;
  operator.disabled = !wantsOperator;
}

function clearError() {
  error.textContent = '';
  for (const field of $$('#quote [aria-invalid]')) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}
function reportError(message, field) {
  error.textContent = message;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', 'error');
  field.focus();
  error.scrollIntoView({ block: 'nearest' });
  return false;
}

function validate() {
  switch (currentStep) {
    case 0:
      if (!form.elements.profile.value) return reportError('Escolha para quem é o plano.', form.elements.profile[0]);
      break;
    case 1:
      if (!people.validity.valid) return reportError('Informe um número inteiro de 1 a 9.999 pessoas.', people);
      for (const index of ageValues.keys()) {
        if (index >= people.valueAsNumber) ageValues.delete(index);
      }
      break;
    case 2:
      city.value = city.value.trim().replace(/\s+/g, ' ');
      if (!/^\p{L}[\p{L}\p{M} .'’\-]*\p{L}$/u.test(city.value)) {
        return reportError('Digite o nome da cidade, como São Paulo.', city);
      }
      if (!state.value) return reportError('Selecione o estado.', state);
      break;
    case 3:
      if (!form.elements.preference.value) return reportError('Selecione uma opção para continuar.', form.elements.preference[0]);
      if (operator.required && !operator.value) return reportError('Escolha a operadora que você prefere.', operator);
      break;
  }
  return true;
}

function buildReview() {
  const summary = $('#review');
  const answers = [
    ['Tipo de plano', profileNames[form.elements.profile.value], 0],
    ['Quantidade de pessoas', people.value, 1],
    ['Faixas etárias', describeAges(), 1],
    ['Localização', `${city.value} - ${state.value}`, 2],
    ['Preferência', preference(), 3]
  ];
  summary.replaceChildren();
  for (const [label, value, step] of answers) {
    const row = document.createElement('div');
    const title = document.createElement('dt');
    const answer = document.createElement('dd');
    const action = document.createElement('dd');
    const edit = document.createElement('button');
    title.textContent = label;
    answer.textContent = value;
    edit.type = 'button';
    edit.className = 'text-link';
    edit.textContent = 'Editar';
    edit.setAttribute('aria-label', 'Editar ' + label.toLowerCase());
    edit.addEventListener('click', () => {
      editing = true;
      showStep(step);
    });
    action.append(edit);
    row.append(title, answer, action);
    summary.append(row);
  }
  const lines = answers.map(([label, value]) => `${label}: ${value}`);
  send.href = whatsappLink([
    'Olá, Rosane! Vim pelo seu site e gostaria de solicitar uma cotação.',
    '', ...lines, '', 'Poderia me apresentar as opções disponíveis?'
  ].join('\n'));
}

function showStep(index, moveFocus = true) {
  clearError();
  currentStep = index;
  steps.forEach((step, i) => { step.hidden = i !== index; });
  if (index === 1) updateAges();
  if (index === 3) updatePreference();
  if (index === last) {
    editing = false;
    buildReview();
  } else {
    send.removeAttribute('href');
  }
  $('#step-label').textContent = `Etapa ${index + 1} de ${steps.length}`;
  progress.value = index + 1;
  back.hidden = index === 0;
  next.hidden = index === last;
  send.hidden = index !== last;
  $('.next span').textContent = editing ? 'Atualizar resumo' : index === last - 1 ? 'Revisar cotação' : 'Continuar';
  if (moveFocus) {
    steps[index].querySelector('legend').focus({ preventScroll: true });
    form.scrollIntoView({ block: 'start' });
  }
  scheduleUpdate();
}

for (const link of $$('[data-profile]')) {
  link.addEventListener('click', () => {
    form.elements.profile.value = link.dataset.profile;
    editing = false;
    showStep(0, false);
  });
}
for (const button of $$('[data-change]')) {
  button.addEventListener('click', () => {
    if (!people.validity.valid) people.value = 1;
    else people.stepUp(Number(button.dataset.change));
    clearError();
    updateAges();
  });
}
for (const button of $$('[data-page]')) {
  button.addEventListener('click', () => {
    agePage += Number(button.dataset.page);
    updateAges();
    ages.querySelector('select').focus();
  });
}
people.addEventListener('input', updateAges);
form.addEventListener('input', clearError);
form.addEventListener('change', updatePreference);
back.addEventListener('click', () => {
  editing = false;
  showStep(currentStep - 1);
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (currentStep < last && validate()) showStep(editing ? last : currentStep + 1);
});
showStep(0, false);
form.hidden = false;
updateNavigation();
