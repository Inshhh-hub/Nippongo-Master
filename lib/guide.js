// Plain-English sound guides for kana
const V = { a: '“a” as in “father”', i: '“ee” as in “see”, but shorter', u: '“oo” as in “food”, with relaxed lips', e: '“e” as in “bed”', o: '“o” as in “or”, but shorter' };
const S = {
  shi: '“she”, but shorter', chi: '“chee” as in “cheese”, but shorter', tsu: '“ts” as in “cats”, then a short “oo”', fu: 'Between “foo” and “hoo”. Blow gently through both lips',
  n: 'A humming “n”. It takes a full beat of its own', ji: '“jee” as in “jeep”, but shorter', zu: '“zoo”, but shorter', wa: '“wa” as in “want”',
};
const C = { r: 'a quick tap of the tongue, between English “r” and “l”', g: 'a hard “g” as in “go”', h: 'a light “h”', y: '“y” as in “yes”' };
export function soundGuide(r, c) {
  if (/^[をヲ]$/.test(c)) return 'Said the same as お, a short “o”. Used only as the object particle.';
  if (S[r]) return S[r] + '.';
  if (V[r]) return V[r][0].toUpperCase() === V[r][0] ? V[r] + '.' : V[r] + '.';
  const m = r.match(/^(.*?)([aiueo])$/);
  if (!m) return `Say “${r}” in one beat.`;
  const [, k, v] = m;
  if (/^[^aeiou]+y$/.test(k) || ['sh', 'ch', 'j'].includes(k)) return `Say “${r}” in one quick beat. Don’t separate it into two sounds. The vowel is ${V[v]}.`;
  return C[k] ? `${C[k][0].toUpperCase()}${C[k].slice(1)}, then ${V[v]}.` : `“${k}” followed by ${V[v]}.`;
}
