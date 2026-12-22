import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS as RUTA,
  crearDescuento,
  planillaConDias,
  prestamoDe,
  recibosDe,
} from './planilla-descuentos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de saldo'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de saldo',
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Saldo de descuentos',
    usuario: 'propietariosaldodescuentos',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Saldo',
    permisos: [
      ...PERMISOS_BASE_DE_DESCUENTOS,
      'planilla.montos.ver',
      'planilla.planillas.aprobar',
      'planilla.planillas.anular',
    ],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de saldo'`, []);
});

const nuevaSemana = () => planillaConDias(cuenta, { escenario, semana: semana++ });
const calcular = async (planillaId: string) => {
  const r = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  if (r.estado !== 200) throw new Error(JSON.stringify(r.cuerpo));
};
const aprobar = (planillaId: string) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
const montoDe = async (planillaId: string, descuentoId: string) =>
  (await recibosDe(cuenta.propietario, planillaId))[0]!.lineas.find((l) => l.descuentoProgramadoId === descuentoId)
    ?.monto;

describe('un descuento no se descuenta dos veces', () => {
  it('con dos planillas calculadas, la segunda no toma lo que la primera ya tomó', async () => {
    const descuento = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '40.00', montoTotal: '40.00' }),
    );
    const primera = await nuevaSemana();
    const segunda = await nuevaSemana();

    await calcular(primera);
    await calcular(segunda);

    expect(await montoDe(primera, descuento.id)).toBe('40.00');
    expect(await montoDe(segunda, descuento.id)).toBeUndefined();
    await cuenta.propietario.post(`${RUTA}/${descuento.id}/anular`, { motivo: 'Fin de la prueba' });
  });

  it('al anular la planilla que lo cubrió, la otra calculada debe volver a calcularse', async () => {
    const descuento = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '40.00', montoTotal: '40.00' }),
    );
    const primera = await nuevaSemana();
    const segunda = await nuevaSemana();
    await calcular(primera);
    await calcular(segunda);
    const aprobada = await aprobar(primera);
    const anulada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${primera}/anular`, { motivo: 'Se calculó mal' });
    expect([aprobada.estado, anulada.estado], JSON.stringify([aprobada.cuerpo, anulada.cuerpo])).toEqual([200, 200]);

    const rechazada = await aprobar(segunda);
    await calcular(segunda);

    expect(rechazada.cuerpo.error.codigo).toBe('descuentos_cambiados_despues_de_calcular');
    expect(await montoDe(segunda, descuento.id)).toBe('40.00');
  });
});

describe('el recibo dice qué descuento de un tercero no tiene saldo conocido', () => {
  it('lo marca en la línea sin monto total y no en la que lo tiene (la ventana de ajuste pide confirmar el saldo)', async () => {
    const sinTotal = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '10.00', montoTotal: null }),
    );
    const conTotal = await crearDescuento(cuenta.propietario, prestamoDe(escenario));
    const planillaId = await nuevaSemana();
    await calcular(planillaId);

    const [recibo] = await recibosDe(cuenta.propietario, planillaId);
    const lineaDe = (id: string) => recibo!.lineas.find((linea) => linea.descuentoProgramadoId === id);

    expect(lineaDe(sinTotal.id)).toMatchObject({ sinSaldoConocido: true });
    expect(lineaDe(conTotal.id)).toMatchObject({ sinSaldoConocido: false });
    await cuenta.propietario.post(`${RUTA}/${sinTotal.id}/anular`, { motivo: 'Fin de la prueba' });
    await cuenta.propietario.post(`${RUTA}/${conTotal.id}/anular`, { motivo: 'Fin de la prueba' });
  });
});
