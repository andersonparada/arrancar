import { beforeEach, describe, expect, it } from 'vitest';
import { DivisionInvalida } from '../../../dominio/errores-de-divisiones.js';
import {
  armarDivisiones,
  operadorDeDivisiones as operador,
  solicitudDeDivision,
} from '../../../pruebas/armar-divisiones.soporte.js';
import { DividirCiclo } from './dividir-ciclo.js';

let a: ReturnType<typeof armarDivisiones>;

beforeEach(() => {
  a = armarDivisiones();
});

const dividirEl = (fecha: string) =>
  new DividirCiclo(a.dependencias).ejecutar(operador, {
    cicloId: a.origen.id.valor,
    solicitud: solicitudDeDivision({ fecha }),
    vista: { verCostos: true, puedeEditarCiclos: true },
  });

describe('la fecha de la división', () => {
  it('no puede ser anterior a la siembra del origen', async () => {
    await expect(dividirEl('2026-05-01')).rejects.toBeInstanceOf(DivisionInvalida);
    expect(a.divisiones.guardadas).toEqual([]);
    await expect(dividirEl('2026-05-02')).resolves.toBeDefined();
  });

  it('no puede ser anterior al inicio de la empresa en el sistema', async () => {
    a.inicioDeLaEmpresa.valor = '2026-06-15';

    await expect(dividirEl('2026-06-14')).rejects.toBeInstanceOf(DivisionInvalida);
    await expect(dividirEl('2026-06-15')).resolves.toBeDefined();
  });

  it('sin fecha de inicio de la empresa solo rigen la siembra y el día de hoy', async () => {
    a.inicioDeLaEmpresa.valor = null;

    await expect(dividirEl('2026-05-10')).resolves.toBeDefined();
  });

  it('no puede ser futura', async () => {
    await expect(dividirEl('2026-07-11')).rejects.toBeInstanceOf(DivisionInvalida);
    await expect(dividirEl('2026-07-10')).resolves.toBeDefined();
  });
});
