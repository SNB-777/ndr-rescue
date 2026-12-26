// Illustrative pilot settings, not merchant commitments. The TMS supplies the
// brand. Only the isolated practice route accepts a browser-selected profile.
const standard = {
  tone:'direct',
  languages:['en','hinglish','hi','ta'],
  actions:['reattempt','address','payment-mode','rto']
};
const profiles = new Map([
  ['boat',{...standard,tone:'warm'}],
  ['pilot direct',{
    tone:'formal',languages:['en','hi','hinglish'],
    actions:['reattempt','address','rto']
  }]
]);

export function profile(brand) {
  return profiles.get(String(brand??'').trim().toLowerCase()) ?? standard;
}
