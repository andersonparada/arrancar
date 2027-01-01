import { beforeEach, describe, expect, it } from 'vitest';
import { escenarioDeCasos } from '../../../pruebas/escenario-de-casos.js';
import type { SolicitudDeNoPrevisto } from '../../dto/presupuesto.dto.js';
import { AgregarNoPrevisto } from './agregar-no-previsto.js';

const CLAVE = '7b1d3f0e-5a53-4a0e-9d0a-0a8f2a7c1b22';

let e: ReturnType<typeof escenarioDeCasos>;
let presupuestoId = '';
let rubroId = '';
let renglonId = '';

beforeEach(async () => {
  e = escenarioDeCasos();
  rubroId = await e.rubro();
  presupuestoId = (await e.crear()).id;
  renglonId = (await e.agregar(presupuestoId, rubroId)).id;
});

const agregar = (cambios: Partial<SolicitudDeNoPrevisto> = {}) =>
  new AgregarNoPrevisto(e.dependencias).ejecutar(e.operador, {
    presupuestoId,
    solicitud: {
      ...{ rubroId, mes: '2026-07-01', descripcion: 'Bomba', mesesParaPagar: 0, monto: '300', motivo: null },
      ...cambios,
    },
  });

const montos = async () => (await e.memoria.renglones(presupuestoId)).map((r) => [r.monto, r.montoVigente]);

describe('agregar algo no previsto', () => {
  beforeEach(() => e.aprobar(presupuestoId));

  it('queda con original en cero y el monto como ampliación, auditado', async () => {
    await agregar();

    expect(await montos()).toEqual([
      ['1000.00', '1000.00'],
      ['0.00', '300.00'],
    ]);
    expect(await e.memoria.cambios()).toMatchObject([{ clase: 'ampliacion', monto: '300.00' }]);
    expect(e.auditoria.acciones().at(-1)).toBe('presupuestos.presupuestos:corregir');
  });

  it('puede salir de otro renglón, como traslado y hasta lo que ese tenga', async () => {
    await expect(agregar({ renglonOrigenId: renglonId, monto: '1000.01' })).rejects.toThrow('más de lo que');
  });

  it('el traslado baja el otro renglón y no sube el total', async () => {
    await agregar({ renglonOrigenId: renglonId });

    expect(await montos()).toEqual([
      ['1000.00', '700.00'],
      ['0.00', '300.00'],
    ]);
  });

  it('repetido con la misma clave no se agrega otra vez; con otro contenido se rechaza', async () => {
    await agregar({ claveDeIdempotencia: CLAVE });
    await agregar({ claveDeIdempotencia: CLAVE });

    expect(await montos()).toHaveLength(2);
    await expect(agregar({ claveDeIdempotencia: CLAVE, mes: '2026-08-01' })).rejects.toThrow('otros datos');
  });

  it('el mes debe ser del presupuesto y el monto mayor que cero', async () => {
    await expect(agregar({ mes: '2030-01-01' })).rejects.toThrow();
    await expect(agregar({ monto: '0' })).rejects.toThrow('mayor que cero');
  });
});

it('en un borrador no: ahí se anota como cualquier renglón', async () => {
  await expect(agregar()).rejects.toThrow('aprobado');
});
