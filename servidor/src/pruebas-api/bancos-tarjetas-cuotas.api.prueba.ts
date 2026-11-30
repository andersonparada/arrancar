/**
 * TC-3: las compras en cuotas de una tarjeta (el interés va aparte) y los consumos por documentar
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.2 y §4.6).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoDeSistema, conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import {
  cargoEnTarjeta,
  crearTarjeta,
  iniciarConciliacionDelCorte,
  registrarCorte,
  terminarConciliacionDeTarjeta,
} from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let autoriza: ClienteApi;
let bancoId = '';
let monetariaId = '';
let conceptoId = '';

const conciliacion = (id: string) => `/api/bancos/conciliaciones/${id}`;
const nota = (id: string) => `/api/bancos/notas/${id}`;

interface CuotaVista {
  id: string;
  numero: number;
  marcada: boolean;
}

/** Concilia un corte: marca las cuotas dadas, termina y autoriza; devuelve el documento marcado. */
async function conciliarCorte(datos: { tarjetaId: string; fecha: string; saldo: string; cuotas: number[] }) {
  const corte = await registrarCorte(cuenta.propietario, {
    cuentaBancariaId: datos.tarjetaId,
    fechaDeCorte: datos.fecha,
    saldoAlCorte: datos.saldo,
  });
  const iniciada = await iniciarConciliacionDelCorte(cuenta.propietario, datos.tarjetaId, corte.cuerpo.id);
  expect(iniciada.estado).toBe(201);
  const candidatas = iniciada.cuerpo.cuotasCandidatas as CuotaVista[];
  const cuotaIds = candidatas.filter((c) => datos.cuotas.includes(c.numero)).map((c) => c.id);
  const marcada = await cuenta.propietario.put(`${conciliacion(iniciada.cuerpo.id)}/marcas`, {
    movimientoIds: [],
    cuotaIds,
  });
  const terminada = await terminarConciliacionDeTarjeta(cuenta.propietario, iniciada.cuerpo.id);
  expect(terminada.estado).toBe(200);
  const autorizada = await autoriza.post(`${conciliacion(iniciada.cuerpo.id)}/autorizar`, {});
  expect(autorizada.estado).toBe(200);
  return { id: iniciada.cuerpo.id as string, marcada };
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Cuotas', usuario: 'propietariocuotas', modulos: ['bancos'] });
  monetariaId = await crearCuentaBancaria(cuenta.propietario, 'Monetaria de cuotas');
  bancoId = (await cuenta.propietario.get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
  conceptoId = await conceptoGeneral(cuenta.propietario);
  autoriza = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Autoriza',
    apellidos: 'Cuotas',
    permisos: ['bancos.conciliaciones.ver', 'bancos.conciliaciones.autorizar'],
  });
});

describe('las compras en cuotas', () => {
  it('reparte el total en cuotas y la última absorbe el redondeo', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);

    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-01-10',
      monto: '1000.00',
      cuotas: 3,
    });

    expect(cargo.estado).toBe(201);
    expect(cargo.cuerpo.monto).toBe('1000.00');
    expect(cargo.cuerpo.cuotas.map((c: { monto: string }) => c.monto)).toEqual(['333.33', '333.33', '333.34']);
  });

  it('solo un cargo de una tarjeta se reparte en cuotas y el número debe ser de 2 a 60', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const base = { conceptoId, fecha: '2026-01-10', monto: '100.00' };

    const enDeposito = await cargoEnTarjeta(cuenta.propietario, { ...base, cuentaBancariaId: monetariaId, cuotas: 3 });
    const una = await cargoEnTarjeta(cuenta.propietario, { ...base, cuentaBancariaId: tarjetaId, cuotas: 1 });
    const muchas = await cargoEnTarjeta(cuenta.propietario, { ...base, cuentaBancariaId: tarjetaId, cuotas: 61 });

    expect(enDeposito.cuerpo.error.codigo).toBe('cuotas_invalidas');
    expect(una.estado).toBe(400);
    expect(muchas.estado).toBe(400);
  });

  it('corregir el cargo rehace las cuotas y anularlo las quita', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-01-10',
      monto: '300.00',
      cuotas: 3,
    });
    const { cuerpo: actual } = await cuenta.propietario.get(nota(cargo.cuerpo.id));

    const corregido = await cuenta.propietario.put(nota(cargo.cuerpo.id), {
      ...actual,
      monto: '400.00',
      cuotas: 4,
    });
    const anulado = await cuenta.propietario.post(`${nota(cargo.cuerpo.id)}/anular`, { motivo: 'Compra devuelta' });

    expect(corregido.cuerpo.cuotas.map((c: { monto: string }) => c.monto)).toEqual([
      '100.00',
      '100.00',
      '100.00',
      '100.00',
    ]);
    expect(anulado.estado).toBe(200);
    expect(anulado.cuerpo.cuotas).toEqual([]);
  });

  it('cuotas marcadas en tres cortes: el cargo queda conciliado al marcar la última y mientras tanto no se toca', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-01-10',
      monto: '1200.00',
      cuotas: 3,
    });

    // Enero: el emisor facturó la cuota 1; quedan 800.00 por facturar.
    const enero = await conciliarCorte({ tarjetaId, fecha: '2026-01-31', saldo: '400.00', cuotas: [1] });
    const eneroAutorizada = await cuenta.propietario.get(conciliacion(enero.id));
    const [foto] = await comoPropietario<{ foto: string | null }>(
      `select foto_total_cuotas_por_facturar as foto from bancos.conciliaciones where id = $1`,
      [enero.id],
    );
    const sinTocar = await cuenta.propietario.post(`${nota(cargo.cuerpo.id)}/anular`, { motivo: 'Prueba' });

    expect(enero.marcada.cuerpo.cuotasCandidatas).toHaveLength(3);
    expect(enero.marcada.cuerpo.candidatos).toEqual([]);
    expect(enero.marcada.cuerpo.partidas.cuotasPorFacturar).toHaveLength(2);
    expect(enero.marcada.cuerpo.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-400.00');
    expect(enero.marcada.cuerpo.diferenciaConElEstadoDeCuenta).toBe('0.00');
    expect(eneroAutorizada.cuerpo.estado).toBe('autorizada');
    expect(foto?.foto).toBe('800.00');
    expect(sinTocar.cuerpo.error.codigo).toBe('cuotas_ya_facturadas');

    // Febrero: la cuota 2; el cargo sigue sin conciliar.
    const febrero = await conciliarCorte({ tarjetaId, fecha: '2026-02-28', saldo: '800.00', cuotas: [2] });
    const aMitad = await cuenta.propietario.get(nota(cargo.cuerpo.id));
    expect(febrero.marcada.cuerpo.cuotasCandidatas.map((c: CuotaVista) => c.numero)).toEqual([2, 3]);
    expect(febrero.marcada.cuerpo.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-800.00');
    expect(aMitad.cuerpo.conciliacionId).toBeNull();

    // Marzo: la última cuota; el cargo queda conciliado en esa conciliación.
    const marzo = await conciliarCorte({ tarjetaId, fecha: '2026-03-31', saldo: '1200.00', cuotas: [3] });
    const alFinal = await cuenta.propietario.get(nota(cargo.cuerpo.id));
    const eliminar = await cuenta.propietario.delete(nota(cargo.cuerpo.id), { motivo: 'Prueba' });

    expect(marzo.marcada.cuerpo.partidas.cuotasPorFacturar).toEqual([]);
    expect(marzo.marcada.cuerpo.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-1200.00');
    expect(alFinal.cuerpo.conciliacionId).toBe(marzo.id);
    expect(alFinal.cuerpo.cuotas.every((c: { conciliada: boolean }) => c.conciliada)).toBe(true);
    expect(eliminar.estado).toBeGreaterThanOrEqual(400);
  });

  it('una cuota ajena o de otra tarjeta no se puede marcar', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const otraId = await crearTarjeta(cuenta.propietario, bancoId);
    await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: otraId,
      conceptoId,
      fecha: '2026-01-10',
      monto: '100.00',
      cuotas: 2,
    });
    const [cuotaAjena] = await comoPropietario<{ id: string }>(
      `select q.id from bancos.cuotas_de_tarjeta q join bancos.movimientos m on m.id = q.movimiento_id
       where m.cuenta_bancaria_id = $1 limit 1`,
      [otraId],
    );
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-01-31',
      saldoAlCorte: '0.00',
    });
    const iniciada = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, corte.cuerpo.id);

    const marcada = await cuenta.propietario.put(`${conciliacion(iniciada.cuerpo.id)}/marcas`, {
      movimientoIds: [],
      cuotaIds: [cuotaAjena!.id],
    });

    expect(marcada.cuerpo.error.codigo).toBe('movimiento_no_conciliable');
  });

  it('eliminar la conciliación suelta las cuotas y el cargo', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-01-10',
      monto: '200.00',
      cuotas: 2,
    });
    const enero = await conciliarCorte({ tarjetaId, fecha: '2026-01-31', saldo: '200.00', cuotas: [1, 2] });
    const conciliado = await cuenta.propietario.get(nota(cargo.cuerpo.id));

    const eliminada = await cuenta.propietario.post(`${conciliacion(enero.id)}/eliminar`, {
      motivo: 'Corte equivocado',
    });
    const suelto = await cuenta.propietario.get(nota(cargo.cuerpo.id));

    expect(conciliado.cuerpo.conciliacionId).toBe(enero.id);
    expect(eliminada.estado).toBe(204);
    expect(suelto.cuerpo.conciliacionId).toBeNull();
    expect(suelto.cuerpo.cuotas.every((c: { conciliada: boolean }) => !c.conciliada)).toBe(true);
  });
});

describe('los consumos de tarjeta por documentar', () => {
  it('un cargo con el concepto de sistema sale en el reporte hasta que se reclasifica', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const consumo = await conceptoDeSistema(cuenta.propietario, 'consumo_por_documentar');
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId: consumo.id,
      fecha: '2026-01-12',
      monto: '75.50',
    });
    const ruta = `/api/bancos/consumos-por-documentar?cuentaBancariaId=${tarjetaId}`;

    const antes = await cuenta.propietario.get(ruta);
    const reclasificado = await cuenta.propietario.post('/api/bancos/notas/reclasificar', {
      movimientoIds: [cargo.cuerpo.id],
      conceptoId,
    });
    const despues = await cuenta.propietario.get(ruta);

    expect(cargo.estado).toBe(201);
    expect(antes.cuerpo).toMatchObject({ totalDeConsumos: 1, montoTotal: '75.50' });
    expect(antes.cuerpo.consumos[0]).toMatchObject({ movimientoId: cargo.cuerpo.id, conciliado: false });
    expect(antes.cuerpo.consumos[0].diasSinDocumentar).toBeGreaterThan(0);
    expect(reclasificado.estado).toBe(200);
    expect(despues.cuerpo).toMatchObject({ totalDeConsumos: 0, montoTotal: '0.00' });
  });

  it('se exporta a Excel con su permiso y sin él no se ve', async () => {
    const sinPermiso = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Consumos',
      permisos: ['bancos.conciliaciones.ver'],
    });

    const exportado = await cuenta.propietario.get('/api/bancos/consumos-por-documentar/exportar');
    const rechazado = await sinPermiso.get('/api/bancos/consumos-por-documentar');

    expect(exportado.estado).toBe(200);
    expect(rechazado.estado).toBe(403);
  });
});
