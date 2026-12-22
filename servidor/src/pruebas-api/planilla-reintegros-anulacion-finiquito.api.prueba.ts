/** PL-8d, revisión: anular un reintegro después de calcular un finiquito también obliga a recalcularlo. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const FIN = '2026-03-06';
const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
const BAJO_MINIMO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba reintegro en finiquito';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reintegro y finiquito',
    usuario: 'reintegrofiniquito',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Del finiquito',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
});

const calcular = async (planillaId: string) => {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const aprobar = (planillaId: string) => aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, BAJO_MINIMO);

describe('un reintegro en un finiquito calculado', () => {
  it('al anularlo, el finiquito no se aprueba sin volver a calcular', async () => {
    const descuento = await crearDescuento(
      cuenta.propietario,
      prestamoDe(escenario, { cuota: '50.00', montoTotal: '200.00' }),
    );
    const terminado = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
    });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    const ordinaria = await planillaConDias(cuenta, { escenario, semana: 0 });
    await calcular(ordinaria);
    expect((await aprobar(ordinaria)).estado).toBe(200);
    const reintegro = await cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${descuento.id}/reintegros`, {
      monto: '20.00',
      motivo: 'Se descontó de más en la planilla',
    });
    expect(reintegro.estado, JSON.stringify(reintegro.cuerpo)).toBe(201);
    const finiquito = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    expect(finiquito.estado, JSON.stringify(finiquito.cuerpo)).toBe(201);
    await calcular(finiquito.cuerpo.id);
    const anulado = await cuenta.propietario.post(
      `${RUTA_DE_DESCUENTOS}/${descuento.id}/reintegros/${reintegro.cuerpo.id}/anular`,
      { motivo: 'Se registró por equivocación' },
    );
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);

    const rechazo = await aprobar(finiquito.cuerpo.id);

    expect(rechazo.cuerpo.error.codigo, JSON.stringify(rechazo.cuerpo)).toBe(
      'descuentos_cambiados_despues_de_calcular',
    );
    await calcular(finiquito.cuerpo.id);
    expect((await aprobar(finiquito.cuerpo.id)).estado).toBe(200);
  });
});
