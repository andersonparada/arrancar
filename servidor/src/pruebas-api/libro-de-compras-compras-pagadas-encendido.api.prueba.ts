/**
 * LC-DP-11, lo que faltaba antes de encender «Compras ya pagadas»: no se ofrece eliminar lo que tuvo pago, se avisa lo
 * pagado antes del primer conteo y «Pago a proveedores» sirve en la nota de débito sin duplicar en Proveedores.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DOCUMENTOS } from './soporte/escenario-de-documentos.js';
import { bien, ComprasConLoGuardado, PAGADA, salidaDe } from './soporte/escenario-de-compras-con-lo-guardado.js';
import { conceptoDeSistema, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { enlazarRol, RUTA_DE_PARTIDAS } from './soporte/escenario-de-hechos-api.js';
import { P } from './ventas-y-cobros.soporte.js';

const CONTEOS = `/api/${P}/conteos-de-valores`;
const AVISO = 'antes de contar el dinero por primera vez';
const entorno = usarEntornoApi();
const c = new ComprasConLoGuardado(entorno);

beforeAll(() => c.preparar('EncendidoPagadas'));

afterAll(() => {
  vi.useRealTimers();
});

describe('una compra que tuvo un pago', () => {
  const fichaDe = (id: string) => bien(c.g.dueno.get(`${RUTA_DOCUMENTOS}/${id}`));

  it('no ofrece eliminarla, ni en la ficha ni en la lista, aunque se quite el pago', async () => {
    const { id, pagoId } = await c.registrar();
    await bien(c.quitar(pagoId));

    const ficha = await fichaDe(id);
    const lista = await bien(c.g.dueno.get(RUTA_DOCUMENTOS));

    expect(ficha).toMatchObject({ puedeAnular: true, puedeEliminar: false, tuvoPagos: true });
    expect(lista.elementos).toContainEqual(expect.objectContaining({ id, puedeEliminar: false }));
    const eliminada = await c.g.dueno.delete(`${RUTA_DOCUMENTOS}/${id}`);
    expect(eliminada.cuerpo.error.codigo).toBe('documento_con_pagos');
  });

  it('la que nunca se pagó sí se puede eliminar', async () => {
    const { id } = await c.registrar({ pago: { situacion: 'pendiente' } });

    expect(await fichaDe(id)).toMatchObject({ puedeEliminar: true, tuvoPagos: false });
  });
});

describe('un pago anterior al primer conteo', () => {
  it('no baja del dinero guardado y se avisa antes de guardar, al guardar y en la ficha', async () => {
    await c.irA('2027-01-12');
    const conteo = await bien(c.g.dueno.post(CONTEOS, { efectivo: '10500.00' }));
    await bien(c.g.dueno.post(`${CONTEOS}/${conteo.id}/ajustes`, { tipo: 'saldo_inicial', motivo: 'Primer conteo' }));
    const antes = await c.guardado();

    const opciones = await bien(c.g.dueno.get('/api/libro-de-compras/opciones-de-pago?fecha=2027-01-05'));
    const { id, pagoId, avisos, avisosSinElDelConteo } = await c.registrar({ fecha: '2027-01-05' });

    expect(opciones.dineroGuardado).toMatchObject({ lleva: false, antesDelPrimerConteo: true });
    expect(avisos.join(' ')).toContain(AVISO);
    // La ficha muestra estos otros cuando el pago ya dice el del conteo.
    expect(avisosSinElDelConteo.join(' ')).not.toContain(AVISO);
    expect(await salidaDe(pagoId)).toBeUndefined();
    expect(await c.guardado()).toBe(antes);
    const { pagos } = await bien(c.g.dueno.get(`${RUTA_DOCUMENTOS}/${id}/pagos`));
    expect(pagos).toMatchObject([{ antesDelPrimerConteo: true }]);
  });

  it('el de después del conteo baja como siempre', async () => {
    const { pagoId, avisos } = await c.registrar({ pago: PAGADA, fecha: '2027-01-12' });

    expect(avisos.join(' ')).not.toContain(AVISO);
    expect(await salidaDe(pagoId)).toMatchObject({ estado: 'vigente' });
  });
});

describe('«Pago a proveedores» con las compras ya pagadas', () => {
  let cuentaBancariaId: string;
  let conceptoId: string;

  beforeAll(async () => {
    await c.irA('2027-01-13');
    cuentaBancariaId = await crearCuentaBancaria(c.g.dueno, 'Principal', '5000.00');
    conceptoId = (await conceptoDeSistema(c.g.dueno, 'pago_a_proveedor')).id;
    const cuenta = await bien(
      c.g.dueno.post('/api/contabilidad/cuentas', {
        ...{ codigo: '1.7', nombre: 'Banco', esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
        ...{ rubro: 'efectivo', claseDeFlujo: 'efectivo' },
      }),
    );
    await enlazarRol(c.e, { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaId: cuenta.id });
    await enlazarRol(c.e, { rol: 'concepto_bancario', llave: conceptoId, cuentaId: c.cuentas.proveedores });
  });

  const nota = (monto: string) =>
    bien(
      c.g.dueno.post('/api/bancos/notas', {
        ...{ cuentaBancariaId, tipo: 'debito', fecha: c.hoy, monto, conceptoId },
        ...{ referencia: 'TR-1', beneficiario: 'Agroservicio', observaciones: null },
      }),
    );

  const lineasDe = async (modulo: string, documentoId: string) => {
    const origen = `origenModulo=${modulo}&origenDocumentoId=${documentoId}`;
    const pagina = await bien(c.g.dueno.get(`${RUTA_DE_PARTIDAS}?${origen}`));
    expect(pagina.elementos).toHaveLength(1);
    const partida = await bien(c.g.dueno.get(`${RUTA_DE_PARTIDAS}/${pagina.elementos[0].id}`));
    return partida.lineas.map((l: Record<string, string>) => [l.cuentaId, l.debe, l.haber]);
  };

  it('la nota de débito lo admite, no queda marcada para nadie y paga la factura', async () => {
    const antes = await c.saldo('proveedores');
    const movimiento = await nota('1120.00');
    expect(movimiento).toMatchObject({ marcadaParaModulo: null, puedeCorregir: true });
    const opciones = await bien(c.g.dueno.get('/api/libro-de-compras/opciones-de-pago'));
    expect(opciones.movimientos).toContainEqual(expect.objectContaining({ id: movimiento.id }));

    const { pagoId } = await c.registrar({
      pago: { situacion: 'pagada', forma: 'banco', movimientoBancarioId: movimiento.id },
    });

    const proveedores = c.cuentas.proveedores;
    expect(await lineasDe('bancos.movimientos', movimiento.id)).toContainEqual([proveedores, '1120.00', '0.00']);
    expect(await lineasDe('libro-de-compras.pagos', pagoId)).toEqual([
      [proveedores, '1120.00', '0.00'],
      [proveedores, '0.00', '1120.00'],
    ]);
    expect(await c.saldo('proveedores')).toBe(antes);
    const ligada = await bien(c.g.dueno.get(`/api/bancos/notas/${movimiento.id}`));
    expect(ligada).toMatchObject({ marcadaParaModulo: null, puedeAnular: false });
  });
});
