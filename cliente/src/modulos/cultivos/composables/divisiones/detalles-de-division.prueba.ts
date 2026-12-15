import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Division } from '../../servicios/divisiones.api';
import { detallesDeDivision, otroCicloDe, tituloDeDivision } from './detalles-de-division';

const division: Division = {
  id: 'd1',
  localidadId: 'l1',
  cicloDeOrigenId: 'c1',
  cicloDeOrigenCodigo: 'MIL-1',
  cicloNuevoId: 'c2',
  cicloNuevoCodigo: 'MIL-1-B',
  fecha: '2027-03-15',
  areaTrasladadaM2: '4000.00',
  areaDelOrigenM2: '10000.00',
  monto: '800.00',
  estado: 'vigente',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  renglones: [{ rubroId: 'r1', rubroNombre: 'Insumos', monto: '800.00' }],
};
const mostrar = (m2: string | null) => `${m2} m²`;

describe('otroCicloDe', () => {
  it('desde el origen el otro es el nuevo y al revés', () => {
    expect(otroCicloDe(division, 'c1')).toMatchObject({ id: 'c2', papel: 'Ciclo nuevo' });
    expect(otroCicloDe(division, 'c2')).toMatchObject({ id: 'c1', papel: 'Ciclo de origen' });
  });
});

describe('detallesDeDivision', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('una vigente muestra lo trasladado por rubro y no lo de deshacer', () => {
    const etiquetas = detallesDeDivision(division, mostrar).map(({ etiqueta }) => etiqueta);
    expect(etiquetas).toContain('Por rubro');
    expect(etiquetas).not.toContain('Deshecha');
    expect(tituloDeDivision(division)).toBe('MIL-1 → MIL-1-B');
  });

  it('una anulada dice por qué se deshizo', () => {
    const anulada = { ...division, estado: 'anulada' as const, motivoDeAnulacion: 'Por error' };
    const deshecha = detallesDeDivision(anulada, mostrar).find(({ etiqueta }) => etiqueta === 'Deshecha');
    expect(deshecha?.valor).toContain('Por error');
  });
});
