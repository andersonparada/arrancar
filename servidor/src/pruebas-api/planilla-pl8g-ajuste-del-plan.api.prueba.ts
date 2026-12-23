/**
 * PL-8g: el ajuste a mano de un anticipo en una planilla ordinaria respeta los períodos mínimos de su plan (CT art. 99),
 * salvo petición escrita de pago anticipado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { crearDescuento } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const MOTIVO = 'Se cobra de más en esta planilla';
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let ruta: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ajuste del plan',
    usuario: 'propietarioajustedelplan',
    modulos: ['terceros', 'planilla'],
  });
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.provisiones.indemnizacion',
    valor: 'ninguna',
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  await crearDescuento(cuenta.propietario, {
    trabajadorId: escenario.trabajadorId,
    clase: 'anticipo',
    forma: 'cuota',
    cuota: '10.00',
    montoTotal: '100.00',
    fechaDeInicio: '2026-03-02',
    autorizacionEscrita: true,
  });
  const { id } = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const novedades = ['02', '03', '04', '05', '06'].map((dia) => novedadDeDias(escenario, `2026-03-${dia}`));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/novedades`, { novedades });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  const recibos = await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/recibos`);
  const recibo = recibos.cuerpo[0];
  const linea = recibo.lineas.find((l: { naturaleza: string }) => l.naturaleza === 'anticipo');
  ruta = `${RUTA_DE_PLANILLAS}/${id}/recibos/${recibo.id}/lineas/${linea?.id}`;
});

describe('ajustar a mano un anticipo', () => {
  it('no pasa de la cuota del plan sin la petición escrita', async () => {
    const respuesta = await cuenta.propietario.patch(ruta, { monto: '50.00', motivo: MOTIVO });

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('ajuste_sobre_el_plan');
  });

  it('con la petición escrita pasa, y queda escrita en el motivo', async () => {
    const respuesta = await cuenta.propietario.patch(ruta, {
      monto: '50.00',
      motivo: MOTIVO,
      peticionDePagoAnticipado: 'carta del 03/03/2026',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(JSON.stringify(respuesta.cuerpo)).toContain('pago anticipado: carta del 03/03/2026');
  });
});
