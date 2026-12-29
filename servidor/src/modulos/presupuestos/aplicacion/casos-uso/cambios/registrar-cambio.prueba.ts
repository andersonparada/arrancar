import { beforeEach, describe, expect, it } from 'vitest';
import { escenarioDeCasos } from '../../../pruebas/escenario-de-casos.js';
import type { SolicitudDeCambio } from '../../dto/presupuesto.dto.js';
import { RegistrarCambio } from './registrar-cambio.js';

const CLAVE = '7b1d3f0e-5a53-4a0e-9d0a-0a8f2a7c1b11';

let e: ReturnType<typeof escenarioDeCasos>;
let presupuestoId = '';
let renglonId = '';
let otroId = '';

beforeEach(async () => {
  e = escenarioDeCasos();
  const rubroId = await e.rubro();
  presupuestoId = (await e.crear()).id;
  renglonId = (await e.agregar(presupuestoId, rubroId)).id;
  otroId = (await e.agregar(presupuestoId, rubroId, { mes: '2026-07-01' })).id;
  await e.aprobar(presupuestoId);
});

const cambiar = (cambios: Partial<SolicitudDeCambio> = {}) =>
  new RegistrarCambio(e.dependencias).ejecutar(e.operador, {
    presupuestoId,
    solicitud: { clase: 'ampliacion', renglonId, monto: '3500', motivo: null, ...cambios },
  });

const vigentes = async () => (await e.memoria.renglones(presupuestoId)).map((r) => r.montoVigente);

describe('registrar un cambio', () => {
  it('repetido con la misma clave no se anota otra vez', async () => {
    await cambiar({ claveDeIdempotencia: CLAVE });
    const repetido = await cambiar({ claveDeIdempotencia: CLAVE, monto: '3500.00' });

    expect(repetido.renglones[0]).toMatchObject({ montoVigente: '4500.00' });
    expect(await e.memoria.cambios()).toHaveLength(1);
    expect(e.auditoria.acciones().filter((accion) => accion.endsWith('corregir'))).toHaveLength(1);
  });

  it('la misma clave con otro monto se rechaza', async () => {
    await cambiar({ claveDeIdempotencia: CLAVE });

    await expect(cambiar({ claveDeIdempotencia: CLAVE, monto: '10' })).rejects.toThrow('otros datos');
    expect(await vigentes()).toEqual(['4500.00', '1000.00']);
  });

  it('dice claro que la suma pasa del máximo, también al trasladar', async () => {
    await expect(cambiar({ monto: '999999999999' })).rejects.toThrow('monto máximo');
    await cambiar({ monto: '999999998999.99' });

    await expect(
      cambiar({ clase: 'traslado', renglonId: otroId, renglonDestinoId: renglonId, monto: '1' }),
    ).rejects.toThrow('monto máximo');
  });

  it('audita solo los renglones que toca, como estaban', async () => {
    await cambiar({ monto: '100' });

    const { anterior } = e.auditoria.entradas.at(-1)!;
    expect(anterior).toMatchObject({ renglones: [{ id: renglonId, montoVigente: '1000.00' }] });
    expect((anterior as { renglones: unknown[] }).renglones).toHaveLength(1);
  });
});
