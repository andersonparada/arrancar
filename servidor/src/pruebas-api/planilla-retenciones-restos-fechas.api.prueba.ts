/** PL-EMB-1 (§43.16 G, «anular y fechas»): con qué fecha se anula y se paga lo que tuvo reintegros, y lo simultáneo. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import { aprobar, aprobarSemana, calcular, codigoDe, otraOrden } from './planilla-embargos-reintegro.soporte.js';
import {
  lineasPorPagar,
  porTransferencia,
  prepararPagoDeRetencion,
  RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS,
} from './planilla-retenciones-pago.soporte.js';
import { como, quien } from './planilla-retenciones.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se descontó de más al trabajador';
let base: Awaited<ReturnType<typeof prepararPagoDeRetencion>>;

beforeAll(async () => {
  base = await prepararPagoDeRetencion(entorno, 'Fechas con reintegros');
});

const devengoDe = async (planillaId: string) => {
  const [fila] = await comoPropietario<{ devengo: string }>(
    'select fecha_de_devengo::text as devengo from planilla.planillas where id = $1',
    [planillaId],
  );
  return fila!.devengo;
};

const masDias = (fecha: string, dias: number) =>
  new Date(Date.parse(fecha) + dias * 86_400_000).toISOString().slice(0, 10);

async function cuotaSindical(nombre: string, cambios: Record<string, unknown> = {}): Promise<string> {
  const sindicato = await crearTerceroDePrueba(base.cuenta.propietario, nombre);
  const datos = { clase: 'cuota_sindical', beneficiarioTerceroId: sindicato, cuota: '15.00', ...cambios };
  return (await crearDescuento(base.cuenta.propietario, prestamoDe(base.escenario, datos))).id;
}

const reintegrar = (descuentoId: string, cuerpo: Record<string, unknown> = {}) =>
  base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuentoId}/reintegros`, {
    monto: '15.00',
    motivo: MOTIVO,
    ...cuerpo,
  });

const porBanco = () => ({ forma: 'transferencia', cuentaBancariaId: base.cuentaBancariaId });

const anularPlanilla = (planillaId: string, fecha: string) =>
  base.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: MOTIVO, fecha });

const lineaDe = async (descuentoId: string, planillaId: string) => {
  const [fila] = await comoPropietario<{ id: string }>(
    `select l.id from planilla.lineas_de_recibo l join planilla.recibos rc on rc.id = l.recibo_id and rc.vigente
      where l.descuento_programado_id = $1 and rc.planilla_id = $2`,
    [descuentoId, planillaId],
  );
  return fila!.id;
};

describe('lo retenido en dos semanas con la primera devuelta por Bancos (A2)', () => {
  it('la primera planilla no se anula antes de que la segunda retenga, y desde ese día sí', async () => {
    const cuota = await cuotaSindical('Sindicato de dos semanas');
    await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    const primera = await aprobarSemana(base, 1);
    const devuelta = await reintegrar(cuota, { ...porBanco(), fecha: await devengoDe(primera) });
    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(201);
    const segunda = await aprobarSemana(base, 2);
    const desde = await devengoDe(segunda);

    const antes = await anularPlanilla(primera, masDias(desde, -1));

    expect(codigoDe(antes)).toBe('planilla_con_descuentos_por_revisar');
    const despues = await anularPlanilla(primera, desde);
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
  });
});

describe('una planilla que devolvía lo retenido y se anuló después (A1)', () => {
  it('entre su devengo y su anulación lo que allí constaba devuelto no se puede entregar', async () => {
    const cuota = await cuotaSindical('Sindicato de la planilla anulada');
    await base.configurar('planilla.descuentos.forma_de_reintegro', null);
    await aprobarSemana(base, 3);
    const devolucion = await reintegrar(cuota);
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    // Terminada la cuota, la planilla que devuelve no retiene otra vez.
    const terminada = await base.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${cuota}/terminar`, {
      motivo: 'La persona dejó el sindicato',
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    await comoPropietario(`update planilla.novedades set fecha = '2026-04-01' where id = $1`, [
      devolucion.cuerpo.novedadId,
    ]);
    const devuelve = await planillaConDias(base.cuenta, { escenario: base.escenario, semana: 4 });
    await calcular(base, devuelve);
    expect((await aprobar(base, devuelve)).estado).toBe(200);
    const devengo = await devengoDe(devuelve);
    const anulada = await anularPlanilla(devuelve, masDias(devengo, 10));
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    // Hasta que la reversa llega, lo retenido consta devuelto.
    const sinEntregarDesde = async (fecha: string) => {
      const [fila] = await como(base, quien.una, (sql) =>
        sql('select planilla.menor_sin_entregar_desde($1, $2)::text as monto', [cuota, fecha]),
      );
      return fila!.monto;
    };

    expect(await sinEntregarDesde(masDias(devengo, 1))).toBe('0.00');
    expect(await sinEntregarDesde(masDias(devengo, 10))).toBe('15.00');
  });
});

describe('a la vez', () => {
  it('el pago y el reintegro de lo mismo: solo pasa uno', async () => {
    const cuota = await cuotaSindical('Sindicato a la vez');
    await base.configurar('planilla.descuentos.forma_de_reintegro', 'por_bancos');
    const planillaId = await aprobarSemana(base, 5);
    const linea = await lineaDe(cuota, planillaId);

    const [pago, reintegro] = await Promise.all([
      base.cajero.post(PAGOS, porTransferencia(base, [linea])),
      reintegrar(cuota, porBanco()),
    ]);

    expect([pago.estado, reintegro.estado].filter((estado) => estado === 201)).toHaveLength(1);
    expect([pago.estado, reintegro.estado].every((estado) => estado < 500)).toBe(true);
  });

  it('el alta de otra orden mientras se paga: las dos terminan sin fallo inesperado', async () => {
    const [primera] = (await lineasPorPagar(base.cajero)).filter(({ clase }) => clase === 'embargo_comun');

    const [pago, orden] = await Promise.all([
      base.cajero.post(PAGOS, porTransferencia(base, [primera!.lineaId])),
      otraOrden(base),
    ]);

    expect([201, 422]).toContain(pago.estado);
    expect(orden.id).toBeTruthy();
  });
});
