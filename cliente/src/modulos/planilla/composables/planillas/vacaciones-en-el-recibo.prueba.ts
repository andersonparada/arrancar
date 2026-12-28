import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import type { Recibo } from '../../servicios/planillas.api';
import { detallesDeVacaciones, goceDelRecibo } from './vacaciones-en-el-recibo';

const linea = { id: 'l', naturaleza: 'vacaciones_gozadas', novedadId: 'g', cantidad: '17.00', valor: '129.4222' };
const recibos = [{ trabajadorId: 't', lineas: [linea] }] as unknown as Recibo[];
const goce = { id: 'g', fecha: '2027-03-01', diasHabiles: '15.00' } as Novedad;

beforeEach(() => setActivePinia(createPinia()));

describe('las vacaciones en el recibo', () => {
  it('explica los días pagados y los de trabajo', () => {
    const detalle = detallesDeVacaciones(recibos, [goce]).l;
    expect(detalle).toContain('129.42');
    expect(detalle).toContain('de trabajo');
  });

  it('sin montos solo dice los días', () => {
    const sinValor = [{ trabajadorId: 't', lineas: [{ ...linea, valor: null }] }] as unknown as Recibo[];
    expect(detallesDeVacaciones(sinValor, [goce]).l).not.toContain('×');
  });

  it('halla el goce del recibo de la persona', () => {
    expect(goceDelRecibo(recibos, 't')).toBe('g');
    expect(goceDelRecibo(recibos, 'otra')).toBeUndefined();
  });
});
