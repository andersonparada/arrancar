/**
 * PL-8d, §37.18 (decisiones 3 y 4): lo que cerró un finiquito solo se reabre anulando ese finiquito, y una ordinaria
 * anterior reabre lo que cerró otra ordinaria posterior si le queda saldo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  calcularYAprobar,
  diaDe,
  escenarioNuevo,
  finiquito,
  ordinariaAprobada,
  prepararCuenta,
  terminar,
  type Contexto,
} from './planilla-pl8d-terminar.soporte.js';

const entorno = usarEntornoApi();
let contexto: Contexto;

beforeAll(async () => {
  contexto = await prepararCuenta(entorno, 'cierreenfiniquito');
  await fijarVariableDePlanilla(entorno, contexto.cuenta.empresaId, {
    clave: 'planilla.anticipos.anular_abono_de_descuento_cubierto',
    valor: 'reabrir',
  });
});

const estadoDe = async (descuentoId: string) =>
  (
    await comoPropietario<{ estado: string; causa: string | null }>(
      'select estado, causa_del_cierre as causa from planilla.descuentos_programados where id = $1',
      [descuentoId],
    )
  )[0];

const anular = (planillaId: string) =>
  contexto.aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, { motivo: 'Se aprobó por equivocación' });

/** Una deuda de Q100 con abono de Q10, descontada en la semana 0 y cerrada por el finiquito. */
async function cerradaEnFiniquito() {
  const escenario = await escenarioNuevo(contexto);
  const { propietario } = contexto.cuenta;
  const deuda = prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '52.00' });
  const { id } = await crearDescuento(propietario, deuda);
  const abono = await propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/abonos`, {
    monto: '10.00',
    recibidoPor: 'Encargado de la prueba',
    motivo: 'Abono en efectivo de la prueba',
  });
  expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);
  const ordinaria = await ordinariaAprobada(contexto, escenario, 0);
  const fin = diaDe(0, 6);
  await terminar(contexto, escenario, fin);
  const liquidacion = await finiquito(contexto, escenario, { desde: fin, hasta: fin });
  await calcularYAprobar(contexto, liquidacion);
  return { escenario, id, abonoId: abono.cuerpo.id as string, ordinaria, liquidacion };
}

describe('un descuento que cerró un finiquito', () => {
  it('no se reabre por un abono ni por otra planilla; anular el finiquito sí', async () => {
    const caso = await cerradaEnFiniquito();
    expect(await estadoDe(caso.id)).toEqual({ estado: 'terminado', causa: 'planilla' });

    const delAbono = await contexto.cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${caso.id}/abonos/${caso.abonoId}/anular`,
      { motivo: 'Se registró por equivocación' },
    );
    const deLaOrdinaria = await anular(caso.ordinaria);
    const delFiniquito = await anular(caso.liquidacion);

    expect(delAbono.cuerpo.error.codigo, JSON.stringify(delAbono.cuerpo)).toBe('abono_de_descuento_cerrado');
    expect(delAbono.cuerpo.error.mensaje).toContain('Anule primero el finiquito');
    expect(deLaOrdinaria.cuerpo.error.codigo, JSON.stringify(deLaOrdinaria.cuerpo)).toBe(
      'planilla_con_descuento_en_finiquito',
    );
    expect(deLaOrdinaria.cuerpo.error.mensaje).toContain('Anule primero el finiquito');
    expect(delFiniquito.estado, JSON.stringify(delFiniquito.cuerpo)).toBe(200);
    expect(await estadoDe(caso.id)).toEqual({ estado: 'vigente', causa: null });
  });

  it('la base repite el rechazo aunque se salte la aplicación', async () => {
    const caso = await cerradaEnFiniquito();

    await expect(
      comoPropietario(
        `update planilla.descuentos_programados set estado = 'vigente', causa_del_cierre = null,
           cubierto_en_planilla_id = null where id = $1`,
        [caso.id],
      ),
    ).rejects.toThrow('abono_de_descuento_cerrado');
  });
});

describe('una ordinaria cuyo descuento cerró otra posterior', () => {
  it('al anularla se reabre porque vuelve a quedar saldo; la posterior no se toca', async () => {
    const escenario = await escenarioNuevo(contexto);
    const prestamo = prestamoDe(escenario, { cuota: '60.00', montoTotal: '100.00' });
    const { id } = await crearDescuento(contexto.cuenta.propietario, prestamo);
    const primera = await ordinariaAprobada(contexto, escenario, 0);
    const segunda = await planillaConDias(contexto.cuenta, { escenario, semana: 1 });
    await calcularYAprobar(contexto, segunda);

    const anulada = await anular(primera);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await estadoDe(id)).toEqual({ estado: 'vigente', causa: null });
    const vista = await contexto.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${id}`);
    expect(vista.cuerpo.saldo).toBe('60.00');
  });
});
