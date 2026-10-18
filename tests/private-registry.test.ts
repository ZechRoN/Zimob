import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDocument } from '../src/lib/private-registry';

test('Documentos: limites de tamanho e formatos seguros para anexos', () => {
  assert.doesNotThrow(() => validateDocument({ name: 'vistoria.pdf', type: 'application/pdf', size: 10485760 }));
  assert.throws(() => validateDocument({ name: 'vazio.pdf', type: 'application/pdf', size: 0 }), /conteúdo/);
  assert.throws(() => validateDocument({ name: 'grande.pdf', type: 'application/pdf', size: 10485761 }), /10 MB/);
  assert.throws(() => validateDocument({ name: 'pagina.html', type: 'text/html', size: 100 }), /PDF/);
  assert.throws(() => validateDocument({ name: 'a'.repeat(241), type: 'image/png', size: 100 }), /nome/);
});
