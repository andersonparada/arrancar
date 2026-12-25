/**
 * PL-EMB-1, paso 7 (§43.16 G, «7»): la partida del pago de lo retenido y de su anulación, el auxiliar por orden y lo que
 * no sale de Planilla.
 */
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { terminarConAutorizacion } from './soporte/devolucion-de-embargo.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  auxiliar,
  hechosDe,
  lineaDe,
  porEntregar,
  prepararRetencionContable,
  type RetencionContable,
} from './contabilidad-planilla-retenciones.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import {
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
  pagarPorApi,
  porTransferencia,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se anotó por equivocación';
let base: RetencionContable;
let segundaLinea: string;
/** Sin pagos anulados antes: se puede pagar con fecha de marzo. */
let terceraLinea: string;

beforeAll(async () => {
  base = await prepararRetencionContable(entorno, 'Partidas de retenciones');
  segundaLinea = await lineaDe(base.embargoId, await aprobarSemana(base, 1));
  terceraLinea = await lineaDe(base.embargoId, await aprobarSemana(base, 2));
});

const pagar = (lineaId: string, cambios: Record<string, unknown> = {}) =>
  pagarPorApi(base.cajero, porTransferencia(base, [lineaId], cambios));

const anular = async (pagoId: string, cuerpo: Record<string, unknown> = {}) => {
  const respuesta = await base.cajero.post(`${PAGOS}/${pagoId}/anular`, { motivo: MOTIVO, ...cuerpo });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

/** Lo escrito en las filas de retención judicial de un Excel: ahí va el beneficiario reservado. */
async function retencionesDelExcel(respuesta: { estado: number; cuerpo: unknown }): Promise<string> {
  expect(respuesta.estado).toBe(200);
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(respuesta.cuerpo as ExcelJS.Buffer);
  const filas: string[] = [];
  libro.worksheets[0]!.eachRow((fila) => filas.push((fila.values as unknown[]).join('|')));
  return filas.filter((fila) => fila.includes('Retención judicial')).join('\n');
}

const partidaDe = async (pagoId: string) => {
  const [partida] = await comoPropietario<{ id: string }>(
    `select id from contabilidad.partidas
      where origen_modulo = 'planilla.pagos-de-retenciones' and origen_documento_id = $1 and reversa_de_id is null`,
    [pagoId],
  );
  return partida!.id;
};

describe('pagar y anular lo retenido de un embargo', () => {
  let pago: { id: string; numero: number };

  it('el pago carga las retenciones en una línea, con el tercero y la reserva del haber', async () => {
    expect(await porEntregar(base)).toBe(30_000);

    pago = await pagar(base.lineaId);

    expect(await porEntregar(base)).toBe(20_000);
    const lineas = await auxiliar(base);
    const haber = lineas.find((linea) => Number(linea.haber) > 0)!;
    const debe = lineas.filter((linea) => Number(linea.debe) > 0);
    expect(debe).toHaveLength(1);
    expect(debe[0]).toMatchObject({
      debe: '100.00',
      tercero_id: haber.tercero_id,
      referencia_reservada: haber.referencia_reservada,
      permiso_de_lectura: 'planilla.embargos.ver',
      descripcion: 'Retención judicial',
    });
    expect(debe[0]!.referencia_reservada).toMatch(/^EMB-/);
    expect(debe[0]!.glosa).toMatch(/^Pago .+ de retenciones a terceros$/);
  });

  it('el evento no lleva renglones, nombres ni nada de la disputa, y la nota de Bancos no hace otra partida', async () => {
    const [hecho] = await hechosDe(base.cuenta.empresaId, 'planilla.retencion_pagada');

    expect(hecho!.estado).toBe('contabilizado');
    expect(Object.keys(hecho!.datos).sort()).toEqual(
      [
        'anio',
        'beneficiarioTerceroId',
        'clase',
        'cuentaBancariaId',
        'empresaId',
        'fecha',
        'forma',
        'montoCentavos',
        'movimientoId',
        'numero',
        'pagoId',
        'reserva',
      ].sort(),
    );
    expect(await saldoDeLaCuenta(base.cuentas.banco)).toBe(-10_000);
  });

  it('quien no ve embargos lee el mismo total y ningún nombre', async () => {
    const lector = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Contador',
      apellidos: 'Sin embargos',
      permisos: ['contabilidad.partidas.ver'],
    });
    const ruta = `/api/contabilidad/partidas/${await partidaDe(pago.id)}`;
    const conPermiso = await base.cuenta.propietario.get(ruta);
    const sinPermiso = await lector.get(ruta);

    expect(sinPermiso.estado, JSON.stringify(sinPermiso.cuerpo)).toBe(200);
    expect(sinPermiso.cuerpo.total).toBe(conPermiso.cuerpo.total);
    const [tercero] = await comoPropietario<{ nombre: string }>(
      `select t.nombre_mostrar as nombre from planilla.pagos_de_retenciones g
         join terceros.terceros t on t.id = g.beneficiario_tercero_id where g.id = $1`,
      [pago.id],
    );
    expect(JSON.stringify(conPermiso.cuerpo)).toContain(tercero!.nombre);
    expect(JSON.stringify(sinPermiso.cuerpo)).not.toContain(tercero!.nombre);
    expect(JSON.stringify(sinPermiso.cuerpo)).toContain('EMB-');
  });

  it('el Excel del Diario y del Mayor tampoco nombra al beneficiario sin el permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, base.cuenta, {
      nombres: 'Exporta',
      apellidos: 'Sin embargos',
      permisos: ['contabilidad.reportes.ver', 'contabilidad.reportes.exportar'],
    });
    const [tercero] = await comoPropietario<{ nombre: string }>(
      `select t.nombre_mostrar as nombre from planilla.pagos_de_retenciones g
         join terceros.terceros t on t.id = g.beneficiario_tercero_id where g.id = $1`,
      [pago.id],
    );

    for (const reporte of ['diario', 'mayor']) {
      const ruta = `/api/contabilidad/reportes/${reporte}/exportar?desde=2026-01-01&hasta=2026-12-31`;
      const conPermiso = await retencionesDelExcel(await base.cuenta.propietario.get(ruta));
      const sinPermiso = await retencionesDelExcel(await lector.get(ruta));
      expect(conPermiso, reporte).toContain(tercero!.nombre);
      expect(sinPermiso, reporte).not.toContain(tercero!.nombre);
      expect(sinPermiso, reporte).toContain('Beneficiario de embargo (reservado) EMB-');
    }
  });

  it('pagadas dos queda lo de la tercera y al anular el último pago vuelve lo suyo', async () => {
    const segundo = await pagar(segundaLinea);
    expect(await porEntregar(base)).toBe(10_000);

    await anular(segundo.id);

    expect(await porEntregar(base)).toBe(20_000);
    await anular(pago.id);
    expect(await porEntregar(base)).toBe(30_000);
    const hechos = await hechosDe(base.cuenta.empresaId, 'planilla.pago_de_retencion_anulado');
    expect(hechos.map(({ estado }) => estado)).toEqual(['contabilizado', 'contabilizado']);
    expect(JSON.stringify(hechos.map(({ datos }) => datos))).not.toContain(MOTIVO);
  });
});

// Antes de cerrar meses: aprueba una semana más de marzo.
describe('terminar una orden', () => {
  const contar = async () =>
    (await comoPropietario(`select id from contabilidad.partidas where empresa_id = $1`, [base.cuenta.empresaId]))
      .length;

  const terminarPorError = async (descuentoId: string) => {
    const pedida = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/terminar`, {
      motivo: 'La orden es de otra persona',
      porErrorDeRegistro: true,
    });
    expect(pedida.estado, JSON.stringify(pedida.cuerpo)).toBe(200);
    const bandeja = await base.autorizador.get('/api/planilla/autorizaciones-de-embargos?estado=solicitada');
    const [solicitud] = bandeja.cuerpo as { id: string }[];
    const autorizada = await base.autorizador.post(
      `/api/planilla/autorizaciones-de-embargos/${solicitud!.id}/resolver`,
      { decision: 'autorizar', revisoElDocumento: true },
    );
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
  };

  it('no hace partida, tampoco por error de registro', async () => {
    const otra = async (expediente: string) => {
      const orden = embargoDe(base.escenario, { expediente, cuota: '50.00' });
      return (await crearDescuento(base.cuenta.propietario, orden)).id;
    };
    const equivocadaId = await otra('01234-2026-00099');
    const levantadaId = await otra('01234-2026-00100');
    await aprobarSemana(base, 3);
    const antes = await contar();

    await terminarPorError(equivocadaId);
    await terminarConAutorizacion({ solicita: base.cuenta.propietario, autoriza: base.autorizador }, levantadaId);

    expect(await contar()).toBe(antes);
  });
});

describe('con el mes del pago cerrado', () => {
  it('la partida de la anulación cae en la fecha abierta', async () => {
    const antes = await porEntregar(base);
    const pago = await pagar(terceraLinea, { fecha: '2026-03-28' });
    for (const mes of [1, 2, 3]) {
      const cerrado = await cerrarMes(base.cuenta.propietario, mes, { motivo: 'Datos de prueba' });
      expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    }

    const anulado = await anular(pago.id);

    const [reversa] = await comoPropietario<{ fecha: string }>(
      `select fecha::text from contabilidad.partidas where reversa_de_id = $1`,
      [await partidaDe(pago.id)],
    );
    expect(reversa!.fecha).toBe(anulado.fechaDeAnulacion);
    expect(reversa!.fecha > '2026-03-31').toBe(true);
    expect(await porEntregar(base)).toBe(antes);
  });
});
