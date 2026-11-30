import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { UsoDeLaParcela } from '../../servicios/usos.api';
import { detallesDeUso, periodoDelUso } from './detalles-de-uso';

const uso: UsoDeLaParcela = {
  id: 'u1',
  parcelaId: 'p1',
  uso: 'pastoreo',
  detalle: null,
  desde: '2024-01-01',
  hasta: null,
  licenciaInab: null,
  contratoId: null,
  observaciones: null,
  avisos: [],
};

beforeEach(() => setActivePinia(createPinia()));

describe('detalles de un período de uso', () => {
  it('dice si el período sigue vigente', () => {
    expect(periodoDelUso(uso)).toContain('(vigente)');
    expect(periodoDelUso({ ...uso, hasta: '2024-12-31' })).toContain(' hasta ');
    expect(periodoDelUso({ ...uso, hasta: '2024-12-31' })).not.toContain('vigente');
  });

  it('solo muestra lo que tiene', () => {
    expect(detallesDeUso(uso)).toEqual([]);
    const etiquetas = detallesDeUso({ ...uso, licenciaInab: 'L-1', contratoId: 'c1', observaciones: 'x' });
    expect(etiquetas.map(({ etiqueta }) => etiqueta)).toEqual(['Licencia del INAB', 'Origen', 'Observaciones']);
  });
});
