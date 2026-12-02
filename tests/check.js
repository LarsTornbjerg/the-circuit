// The tiny test helper every test file shares.
//   check(name, actual, expected) - prints PASS or FAIL for one check
//   finish()                      - prints the result and exits (code 1 if anything failed)
let failures = 0;

function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`);
}

function finish() {
  console.log(failures ? `\n${failures} test(s) failed` : '\nAll tests passed');
  process.exit(failures ? 1 : 0);
}

module.exports = { check, finish };
