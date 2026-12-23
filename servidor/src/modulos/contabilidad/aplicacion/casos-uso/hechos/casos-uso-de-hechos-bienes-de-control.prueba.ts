import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import {
  aControl,
  aControlVarias,
  armarEscenarioDeLaPuente,
  compraDeActivo,
  compraDeLaNota,
  compraDeLaOtraLinea,
  controlAnulado,
  descarte,
  devolucion,
  facturaDeActivo,
  facturaDeLaOtraLinea,
  notaMarcada,
  operador,
  type EscenarioDeLaPuente,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g: bienes de control con dos compras, la nota marcada, el IVA no acreditable y el cambio de enlaces. */
let e: EscenarioDeLaPuente;

beforeEach(async () => {
  e = await armarEscenarioDeLaPuente();
});

const puenteYGasto = () => [e.saldo(e.cuentas.puente), e.saldo(e.cuentas.gasto)];

const X = { clave: 'costo-x', fecha: '2026-03-20' };
const Y = { clave: 'costo-y', fecha: '2026-03-20', compra: compraDeLaOtraLinea() };

const conceptoCompletado = (salidaId: string) =>
  eventoRegistrado('activos-fijos.concepto_de_gasto_completado', {
    empresaId: operador.empresaId,
    fecha: '2026-03-28',
    conceptoDeGastoId: 'concepto-1',
    salidaId,
    tipo: 'bien_de_control',
    salida: { evento: 'activos-fijos.activo_capitalizado', llave: 'activoId', valor: 'activo-1' },
  });

describe('un bien de control de dos compras, X e Y', () => {
  it('a Y le falta el concepto y se anula X: X se cierra sin partida y al completar Y solo va Y', async () => {
    const control = aControlVarias('2026-03-20', [X, Y], 'costo-y');
    await e.avisar(facturaDeActivo(), facturaDeLaOtraLinea('2026-03-10'), control);
    expect(e.hechos.de(control.id)).toMatchObject({ errorCodigo: 'concepto_de_gasto_pendiente' });

    await e.avisar(controlAnulado({ ...X, fecha: '2026-03-25' }));
    expect(puenteYGasto()).toEqual([200_000, 0]);
    await e.avisar(conceptoCompletado('costo-y'));

    expect(puenteYGasto()).toEqual([100_000, 100_000]);
    expect(e.hechos.de(control.id)!.estado).toBe('contabilizado');
  });
});

describe('una nota de crédito marcada llevada a un bien de control', () => {
  it('rebaja el gasto y deja la puente en cero; anular su costo lo deshace', async () => {
    const compra = compraDeLaNota({ enPuente: true });
    const nota = { clave: 'costo-nc', fecha: '2026-03-21', compra };
    await e.avisar(facturaDeActivo(), aControl({ clave: 'costo-1', fecha: '2026-03-20' }), notaMarcada('2026-03-12'));

    await e.avisar(aControl(nota));
    expect(puenteYGasto()).toEqual([0, 0]);
    await e.avisar(controlAnulado({ ...nota, fecha: '2026-03-25' }));

    expect(puenteYGasto()).toEqual([-100_000, 100_000]);
  });
});

const conIva = () => compraDeActivo({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 });
const gastoEIva = () => [...puenteYGasto(), e.saldo(e.cuentas.ivaNoAcreditable)];

describe('el IVA no acreditable con cuenta propia', () => {
  it('va y vuelve por las mismas cuentas', async () => {
    e.enlaces.enlazar('iva_no_acreditable', e.cuentas.ivaNoAcreditable);
    await e.avisar(facturaDeActivo('2026-03-10', { ivaNoAcreditableCentavos: 12_000 }), descarte(conIva()));
    expect(gastoEIva()).toEqual([0, 100_000, 12_000]);

    await e.avisar(devolucion(conIva()));
    expect(gastoEIva()).toEqual([112_000, 0, 0]);
    await e.avisar(descarte({ ...conIva(), descarteId: 'descarte-2', fecha: '2026-03-28' }));

    expect(gastoEIva()).toEqual([0, 100_000, 12_000]);
  });
});

describe('cambiar el enlace entre la ida y la vuelta', () => {
  it('la vuelta usa las cuentas de la partida, no las del enlace nuevo', async () => {
    await e.avisar(facturaDeActivo(), descarte());
    const nueva = (await e.crearDetalle({ codigo: '1.3', nombre: 'Otra puente' })).id;
    e.enlaces.enlazar('puente_compras_de_activos', nueva);

    await e.avisar(devolucion());

    expect(puenteYGasto()).toEqual([100_000, 0]);
    expect(e.saldo(nueva)).toBe(0);
  });
});
