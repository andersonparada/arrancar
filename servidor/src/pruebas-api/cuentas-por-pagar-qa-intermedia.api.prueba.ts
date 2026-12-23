/**
 * Lo que dejó la QA intermedia del 2026-11-18 (informe `docs/modulos/informe-qa-intermedia-2026-11-18.md`):
 * - una nota ligada a pagos ofrecía «Desmarcar», «Eliminar» y «Reclasificar» aunque el servidor las rechaza
 *   (corregido en QA-R);
 * - un cheque posfechado se ve igual en la ficha, el proveedor y R2 (adenda 2026-11-18): la deuda sigue entera, lo
 *   comprometido va aparte, nada queda disponible y el estado es «Comprometido».
 */

import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { anularPago } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { EscenarioDePagos, RUTA_DE_PAGOS } from './soporte/cuentas-por-pagar-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, consultar, haceDias } from './soporte/escenario-de-documentos.js';
import { conceptoGeneral } from './soporte/escenarios-de-bancos.js';
import { sinModulo } from './soporte/sin-modulo.js';

const entorno = usarEntornoApi();
let e: EscenarioDePagos;

beforeAll(async () => {
  e = await EscenarioDePagos.preparar(entorno, 'cxpqaintermedia');
});

const SIN_ACCIONES = {
  puedeAnular: false,
  puedeCorregir: false,
  puedeDesmarcar: false,
  puedeEliminar: false,
  puedeReclasificar: false,
};

async function notaMarcada(): Promise<string> {
  const creada = await e.propietario().post('/api/bancos/notas', {
    cuentaBancariaId: e.cuentaBancariaId,
    tipo: 'debito',
    fecha: HOY,
    monto: '800.00',
    referencia: 'Débito del banco',
    beneficiario: 'Aseguradora Prueba',
    observaciones: null,
    marcarParaCuentasPorPagar: true,
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id;
}

async function ligar(movimientoId: string, monto = '500.00'): Promise<string> {
  const { proveedor, cargo } = await e.proveedorConCargo();
  const ligada = await e.propietario().post(`${RUTA_DE_PAGOS}/ligar`, {
    forma: 'nota_ligada',
    movimientoId,
    proveedorId: proveedor.proveedorId,
    aplicaciones: [{ cargoId: cargo, monto }],
  });
  expect(ligada.estado, JSON.stringify(ligada.cuerpo)).toBe(201);
  return ligada.cuerpo.id;
}

const sinCuentasPorPagar = (revisar: () => Promise<void>) =>
  sinModulo({ entorno, cuentaId: e.mundo.escenario.cuenta.cuentaId, modulo: 'cuentas-por-pagar' }, revisar);

async function notaConElPagoAnulado(): Promise<string> {
  const id = await notaMarcada();
  expect((await anularPago(e.propietario(), await ligar(id))).estado).toBe(200);
  return id;
}

async function notaLigada(): Promise<string> {
  const id = await notaMarcada();
  await ligar(id);
  return id;
}

const nota = async (id: string) => (await e.propietario().get(`/api/bancos/notas/${id}`)).cuerpo;

describe('las acciones que ofrece una nota ligada', () => {
  it('dice con qué pagos está ligada, y si la aplican entera o en parte', async () => {
    const id = await notaMarcada();
    const primero = await ligar(id, '300.00');
    const liga = (situacion: string, ...ids: string[]) => [
      {
        modulo: 'cuentas-por-pagar',
        clase: 'pagos',
        situacion,
        documentos: ids.map((pagoId) => ({ id: pagoId, numero: expect.any(String) })),
      },
    ];

    expect((await nota(id)).ligas).toEqual(liga('vigente_en_parte', primero));

    const segundo = await ligar(id, '500.00');
    expect((await nota(id)).ligas).toEqual(liga('vigente', primero, segundo));

    expect((await anularPago(e.propietario(), primero)).estado).toBe(200);
    expect((await nota(id)).ligas).toEqual(liga('vigente_en_parte', segundo));
    expect((await anularPago(e.propietario(), segundo)).estado).toBe(200);
    expect((await nota(id)).ligas).toEqual(liga('anulada'));
  });

  it('el servidor rechaza desmarcar y eliminar', async () => {
    const id = await notaLigada();
    const conceptoId = await conceptoGeneral(e.propietario());

    const desmarcar = await e
      .propietario()
      .post(`/api/bancos/notas/${id}/desmarcar`, { motivo: 'Intento', conceptoId });
    const eliminar = await e.propietario().delete(`/api/bancos/notas/${id}`, { motivo: 'Intento' });

    expect(desmarcar.cuerpo.error.codigo).toBe('movimiento_ligado_a_pagos');
    expect(eliminar.cuerpo.error.codigo).toBe('movimiento_ligado_a_pagos');
  });

  it('no ofrece ninguna acción en una nota ya ligada, ni en la ficha ni en las listas', async () => {
    const libre = await notaMarcada();
    const id = await notaLigada();

    const lista = (await e.propietario().get('/api/bancos/notas')).cuerpo as Array<{ id: string }>;
    const reporte = (
      await e
        .propietario()
        .get(`/api/bancos/movimientos/reporte?cuentaBancariaId=${e.cuentaBancariaId}&desde=${HOY}&hasta=${HOY}`)
    ).cuerpo;

    expect(await nota(id)).toMatchObject(SIN_ACCIONES);
    expect(lista.find((n) => n.id === id)).toMatchObject(SIN_ACCIONES);
    expect(reporte.filas.find((f: { id: string }) => f.id === id)).toMatchObject({ puedeReclasificar: false });
    expect(await nota(libre)).toMatchObject({
      ligas: [],
      puedeAnular: true,
      puedeCorregir: true,
      puedeDesmarcar: true,
      puedeEliminar: true,
      puedeReclasificar: true,
    });
  });

  it('con el pago anulado vuelve a ofrecer desmarcar y reclasificar, pero no eliminar', async () => {
    const id = await notaMarcada();
    const pagoId = await ligar(id);

    expect((await anularPago(e.propietario(), pagoId)).estado).toBe(200);

    expect(await nota(id)).toMatchObject({
      puedeAnular: true,
      puedeCorregir: true,
      puedeDesmarcar: true,
      puedeEliminar: false,
      puedeReclasificar: true,
    });
    const eliminada = await e.propietario().delete(`/api/bancos/notas/${id}`, { motivo: 'Intento' });
    expect(eliminada.cuerpo.error.codigo).toBe('movimiento_con_pagos_anulados');
  });

  it('con Cuentas por pagar apagado no ofrece ninguna acción, ligada o solo marcada', async () => {
    const libre = await notaMarcada();
    const ligada = await notaLigada();
    await sinCuentasPorPagar(async () => {
      expect(await nota(ligada)).toMatchObject({ ...SIN_ACCIONES, ligas: [{ modulo: 'cuentas-por-pagar' }] });
      expect(await nota(libre)).toMatchObject(SIN_ACCIONES);
    });
  });

  it('con solo pagos anulados y el módulo apagado, nada si sigue marcada; si se desmarcó antes, anular', async () => {
    const marcada = await notaConElPagoAnulado();
    const desmarcada = await notaConElPagoAnulado();
    const conceptoId = await conceptoGeneral(e.propietario());
    const quitar = await e
      .propietario()
      .post(`/api/bancos/notas/${desmarcada}/desmarcar`, { motivo: 'Ya no es pago', conceptoId });
    expect(quitar.estado, JSON.stringify(quitar.cuerpo)).toBe(200);

    await sinCuentasPorPagar(async () => {
      expect(await nota(marcada)).toMatchObject({ ...SIN_ACCIONES, marcadaParaModulo: 'cuentas-por-pagar' });
      expect(await nota(desmarcada)).toMatchObject({
        marcadaParaModulo: null,
        puedeAnular: true,
        puedeEliminar: false,
      });
    });
  });
});

describe('un cheque posfechado en la ficha y en los reportes', () => {
  it('la ficha y R2 dan la misma deuda y el mismo estado', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();
    const pago = await e.pagar(
      e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }], { fecha: haceDias(-5) }),
    );
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const ficha = (await e.propietario().get(`/api/cuentas-por-pagar/documentos/${cargo}`)).cuerpo;
    const saldoDelProveedor = (
      await e.propietario().get(`/api/cuentas-por-pagar/proveedores/${proveedor.proveedorId}/saldo`)
    ).cuerpo;
    const reporte = (
      await e
        .propietario()
        .get(`/api/cuentas-por-pagar/reportes/documentos?corte=${HOY}&proveedorId=${proveedor.proveedorId}`)
    ).cuerpo;
    const fila = reporte.filas.find((f: { id: string }) => f.id === cargo);

    expect(ficha).toMatchObject({
      estadoDePago: 'comprometido',
      saldo: '1120.00',
      disponible: '0.00',
      comprometido: '1120.00',
    });
    expect(saldoDelProveedor).toMatchObject({
      porPagar: '1120.00',
      comprometido: '1120.00',
      disponible: '0.00',
      cargosConSaldo: 1,
    });
    expect(fila).toMatchObject({
      estadoDePago: 'comprometido',
      saldo: ficha.saldo,
      comprometido: '1120.00',
      disponible: '0.00',
    });
  });
});

describe('el origen de un cheque de Cuentas por pagar (QA intermedia, error 9)', () => {
  it('la lista de cheques de la empresa dice que lo generó Cuentas por pagar', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo();
    const pago = await e.pagar(e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '1120.00' }]));
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const lista = (await e.propietario().get('/api/bancos/cheques')).cuerpo as { moduloDeOrigen: string | null }[];

    expect(lista.some((cheque) => cheque.moduloDeOrigen === 'cuentas-por-pagar')).toBe(true);
  });
});

describe('lo disponible para pagar con un saldo a favor y un posfechado por el total', () => {
  it('da 0.00 en R1, en R2 y en la ficha: lo que está a favor no resta lo disponible', async () => {
    const { proveedor, cargo } = await e.proveedorConCargo('2240.00');
    const { documentos } = e.mundo;
    const datos = { proveedorId: proveedor.proveedorId, nitEmisor: proveedor.nitEmisor };
    const factura = await documentos.registrar({
      ...datos,
      lineas: [{ conceptoId: e.mundo.escenario.conceptoId, total: '1120.00' }],
    });
    await consultar('update cuentas_por_pagar.documentos set retenciones = 784 where documento_id = $1', [factura]);
    await documentos.registrarNota('NCRE', factura, { ...datos, total: '672.00' });
    const pago = await e.pagar(
      e.cheque(proveedor.proveedorId, [{ cargoId: cargo, monto: '2240.00' }], { fecha: haceDias(-5) }),
    );
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBe(201);

    const ruta = '/api/cuentas-por-pagar';
    const r1 = (
      await e
        .propietario()
        .get(`${ruta}/reportes/saldos-por-proveedor?corte=${HOY}&proveedorId=${proveedor.proveedorId}`)
    ).cuerpo;
    const r2 = (
      await e.propietario().get(`${ruta}/reportes/documentos?corte=${HOY}&proveedorId=${proveedor.proveedorId}`)
    ).cuerpo;
    const ficha = (await e.propietario().get(`${ruta}/documentos/${cargo}`)).cuerpo;
    const lista = (await e.propietario().get(`${ruta}/documentos?proveedorId=${proveedor.proveedorId}`)).cuerpo
      .elementos;

    expect(r1.acreedores[0]).toMatchObject({
      totalCargos: '2240.00',
      saldosAFavor: '336.00',
      comprometido: '2240.00',
      disponible: '0.00',
    });
    expect(r1.totales.acreedores.disponible).toBe('0.00');
    expect(r2.filas.find((f: { id: string }) => f.id === cargo)).toMatchObject({
      saldo: '2240.00',
      disponible: '0.00',
    });
    expect(r2.totales).toMatchObject({ saldo: '2240.00', comprometido: '2240.00', disponible: '0.00' });
    expect(ficha.disponible).toBe('0.00');
    const excel = await e
      .propietario()
      .get(`${ruta}/reportes/documentos/exportar?corte=${HOY}&proveedorId=${proveedor.proveedorId}`);
    expect(excel.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(excel.cuerpo as unknown as ExcelJS.Buffer);
    const encabezados = (libro.worksheets[0]!.getRow(1).values as unknown[]).map(String);
    expect(encabezados).toContain('Disponible para pagar');
    // Invariante 3 de diseno-cp5-reportes §2.5: con corte de hoy, lo disponible de R2 es el de la lista.
    for (const fila of r2.filas) {
      expect(lista.find((d: { id: string }) => d.id === fila.id)?.disponible, fila.id).toBe(fila.disponible);
    }
  });
});
