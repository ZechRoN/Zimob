import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rentalMoney } from '../src/lib/rentals';
test('Locações exibem centavos e créditos sem arredondar para reais inteiros', () => {
  assert.match(rentalMoney(1504.37), /1\.504,37/);
  assert.match(rentalMoney(96), /96,00/);
  assert.match(rentalMoney(-0.01), /-.*0,01/);
});
