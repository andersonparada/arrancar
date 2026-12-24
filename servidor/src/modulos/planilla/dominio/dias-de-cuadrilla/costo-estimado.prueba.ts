import { describe, expect, it } from 'vitest';
import { costoEstimadoPorLabor, type PendienteDeLaLabor } from './costo-estimado.js';

const fila = (laborDelDiaId: string, cambios: Partial<PendienteDeLaLabor> = {}): PendienteDeLaLabor => ({
  laborDelDiaId,
  conSueldo: false,
  cotiza: true,
  salarialCentavos: 12636,
  aparteCentavos: 0,
  partes: 10_000,
  pendientes: 1,
  incompletos: 0,
  bonificacionMensualCentavos: 25000,
  ...cambios,
});

const sumar = (labores: ReturnType<typeof costoEstimadoPorLabor>, campo: 'salarialCentavos' | 'bonificacionCentavos') =>
  labores.reduce((total, labor) => total + labor[campo], 0);

describe('el costo estimado de las labores', () => {
  it('caso 33: seis días a Q126.36 suman el séptimo de Q126.36 y la bonificación de Q58.33, redondeada una vez', () => {
    const semana = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => fila(id));

    const labores = costoEstimadoPorLabor(semana, 6);

    expect(sumar(labores, 'salarialCentavos')).toBe(75816 + 12636);
    expect(sumar(labores, 'bonificacionCentavos')).toBe(5833);
    expect(labores).toHaveLength(6);
  });

  it('con sueldo no hay séptimo ni bonificación del descanso, y quien no cotiza no va a las cuotas', () => {
    const [labor] = costoEstimadoPorLabor([fila('a', { conSueldo: true, cotiza: false, salarialCentavos: 15000 })], 6);

    expect(labor).toMatchObject({ salarialCentavos: 15000, salarialConIgssCentavos: 0, bonificacionCentavos: 833 });
  });
});
