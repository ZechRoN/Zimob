import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIPELINE_STAGES, DB_TO_STAGE, STAGE_TO_DB } from '../src/lib/pipeline-stages';

test('each pipeline phase survives a database round trip without merging phases', () => {
  assert.equal(PIPELINE_STAGES.length, 10);
  assert.equal(new Set(Object.values(STAGE_TO_DB)).size, 10);
  for (const stage of PIPELINE_STAGES) assert.equal(DB_TO_STAGE[STAGE_TO_DB[stage.id]], stage.id);
  assert.equal(STAGE_TO_DB.visita_realizada, 'visita_realizada');
  assert.equal(STAGE_TO_DB.negociacao, 'negociacao');
  assert.equal(STAGE_TO_DB.contrato, 'contrato');
});

test('historical closed and lost leads retain their stored keys and visible columns', () => {
  assert.equal(DB_TO_STAGE.fechado, 'fechado');
  assert.equal(PIPELINE_STAGES.find(s => s.id === 'fechado')?.label, 'Finalizado');
  assert.equal(PIPELINE_STAGES.find(s => s.id === 'perdido')?.label, 'Perdido');
});
