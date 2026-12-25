/**
 * PL-EMB-1, paso 7 (§43.16 G, A6): el saldo por fecha con que la base decide cuándo se puede pagar, devolver o anular es
 * el menor saldo acreedor que el auxiliar de Contabilidad tiene desde esa fecha.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { autorizarDevolucion } from './soporte/devolucion-de-embargo.js';
import { comoUsuario } from './soporte/transaccion-de-embargos.js';
import {
  auxiliar,
  lineaDe,
  prepararRetencionContable,
  type LineaDelAuxiliar,
  type RetencionContable,
} from './contabilidad-planilla-retenciones.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, semanaDeHoy } from './planilla-planillas.soporte.js';
import {
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
  lineasPorPagar,
  pagarPorApi,
  porTransferencia,
} from './planilla-retenciones-pago.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se anotó por equivocación';
const HOY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
let base: RetencionContable;

beforeAll(async () => {
  base = await prepararRetencionContable(entorno, 'Fechas de retenciones');
});

const enviar = async (ruta: string, cuerpo: unknown, cliente = base.cuenta.propietario) => {
  const respuesta = await cliente.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

const anular = (pagoId: string) => enviar(`${PAGOS}/${pagoId}/anular`, { motivo: MOTIVO }, base.cajero);

const anularPlanilla = (planillaId: string) => enviar(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: MOTIVO });

async function menorSegunLaBase(descuentoId: string, fecha: string): Promise<number> {
  const [fila] = await comoUsuario({ cuenta: base.cuenta }, (sql) =>
    sql<{ menor: string }>(`select (planilla.menor_sin_entregar_desde($1, $2::date) * 100)::int8::text as menor`, [
      descuentoId,
      fecha,
    ]),
  );
  return Number(fila!.menor);
}

const saldoAl = (lineas: LineaDelAuxiliar[], corte: string) =>
  lineas
    .filter(({ fecha }) => fecha <= corte)
    .reduce((suma, { debe, haber }) => suma + Math.round((Number(haber) - Number(debe)) * 100), 0);

/** En cada día con movimiento, y en algunos sin él: lo que dice la base contra lo que dice el auxiliar. */
async function comprobar(descuentoId: string, delDescuento: (linea: LineaDelAuxiliar) => boolean): Promise<void> {
  const lineas = (await auxiliar(base)).filter(delDescuento);
  const dias = [...new Set(lineas.map(({ fecha }) => fecha))];
  const fechas = [...new Set(['2026-01-15', '2026-03-31', HOY, ...dias])];
  const segunContabilidad = fechas.map((desde) => [
    desde,
    Math.min(...[desde, ...dias.filter((dia) => dia > desde)].map((dia) => saldoAl(lineas, dia))),
  ]);
  const segunLaBase = await Promise.all(
    fechas.map(async (desde) => [desde, await menorSegunLaBase(descuentoId, desde)]),
  );
  expect(segunLaBase).toEqual(segunContabilidad);
}

const delEmbargo = (linea: LineaDelAuxiliar) => linea.referencia_reservada !== null;

describe('el saldo por fecha de un embargo', () => {
  let segunda: string;
  let tercera: string;

  it('con una anulación de «misma fecha»', async () => {
    await base.configurar('bancos.anulaciones.misma_fecha', true);
    const pago = await pagarPorApi(base.cajero, porTransferencia(base, [base.lineaId], { fecha: '2026-04-01' }));
    await anular(pago.id);
    await base.configurar('bancos.anulaciones.misma_fecha', null);

    await comprobar(base.embargoId, delEmbargo);
  });

  it('con pagos, pagos anulados y una planilla anulada', async () => {
    segunda = await aprobarSemana(base, 1);
    tercera = await aprobarSemana(base, 2);
    const primero = await pagarPorApi(base.cajero, porTransferencia(base, [base.lineaId]));
    await comprobar(base.embargoId, delEmbargo);
    await anular(primero.id);
    await pagarPorApi(base.cajero, porTransferencia(base, [await lineaDe(base.embargoId, segunda)]));
    await anularPlanilla(tercera);

    await comprobar(base.embargoId, delEmbargo);
  });

  it('con un reintegro por banco y otro con la planilla', async () => {
    const quienes = { solicita: base.cuenta.propietario, autoriza: base.autorizador };
    await autorizarDevolucion(quienes, base.embargoId, '60.00');
    const reintegros = `${RUTA_DE_DESCUENTOS}/${base.embargoId}/reintegros`;
    const porBanco = { forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId };
    await enviar(reintegros, { monto: '20.00', motivo: MOTIVO, ...porBanco });
    await comprobar(base.embargoId, delEmbargo);
    await enviar(reintegros, { monto: '10.00', motivo: MOTIVO });
    await aprobarSemana(base, semanaDeHoy());

    await comprobar(base.embargoId, delEmbargo);
  });
});

describe('el saldo por fecha de lo que no es embargo, con un beneficiario de un solo descuento', () => {
  it('con un pago, su anulación y un reintegro', async () => {
    const sindicato = await crearTerceroDePrueba(base.cuenta.propietario, 'Sindicato único');
    const datos = { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00' };
    const cuota = (await crearDescuento(base.cuenta.propietario, prestamoDe(base.escenario, datos))).id;
    await aprobarSemana(base, 3);
    const linea = (await lineasPorPagar(base.cajero)).find(({ clase }) => clase === 'cuota_sindical')!;
    const delSindicato = ({ tercero_id }: LineaDelAuxiliar) => tercero_id === sindicato;
    const pago = await pagarPorApi(base.cajero, porTransferencia(base, [linea.lineaId], { fecha: '2026-04-10' }));
    await comprobar(cuota, delSindicato);
    await anular(pago.id);
    await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    await enviar(`${RUTA_DE_DESCUENTOS}/${cuota}/reintegros`, {
      monto: '15.00',
      motivo: MOTIVO,
      forma: 'transferencia',
      cuentaBancariaId: base.cuentaBancariaId,
    });

    await comprobar(cuota, delSindicato);
  });
});
