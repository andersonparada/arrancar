import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { emisionesDeLaConstancia } from './planilla-constancias.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

/** QA-10: a quien se olvidó en la ordinaria se le paga en la complementaria, y esa es la que cita su constancia. */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let companeroId: string;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Constancia con complementaria',
    usuario: 'duenoconcomple',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De complementaria',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  const persona = await nuevaPersona(cuenta);
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId: persona }),
  );
  if (alta.estado !== 201) throw new Error(`Compañero: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  companeroId = alta.cuerpo.trabajador.id;
});

async function enviar(cliente: ClienteApi, ruta: string, cuerpo: object) {
  const respuesta = await cliente.post(`${RUTA_DE_PLANILLAS}${ruta}`, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function pagarLosDias(planillaId: string, trabajadorId: string): Promise<void> {
  const novedades = [{ ...novedadDeDias(escenario, '2026-03-02'), trabajadorId }];
  await enviar(cuenta.propietario, `/${planillaId}/novedades`, { novedades });
  await enviar(cuenta.propietario, `/${planillaId}/calcular`, {});
  await enviar(aprobador, `/${planillaId}/aprobar`, MOTIVO);
}

describe('la planilla que la constancia cita', () => {
  it('es la complementaria que le pagó, no la ordinaria donde no estaba', async () => {
    const ordinaria = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
    await pagarLosDias(ordinaria.id, companeroId);
    const complementaria = await enviar(cuenta.propietario, `/${ordinaria.id}/complementaria`, {});
    await pagarLosDias(complementaria.id, escenario.trabajadorId);
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
      fechaDeFin: FIN,
      causaDeFin: 'fin_de_plazo_u_obra',
      confirmoSinInamovilidad: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const finiquito = await enviar(cuenta.propietario, '/finiquito', {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    await enviar(cuenta.propietario, `/${finiquito.id}/calcular`, {});
    await enviar(aprobador, `/${finiquito.id}/aprobar`, MOTIVO);

    const impresa = await aprobador.get(`${RUTA_DE_PLANILLAS}/${finiquito.id}/constancias.pdf`);

    expect(impresa.estado).toBe(200);
    const [emision] = await emisionesDeLaConstancia(finiquito.id);
    expect(emision?.planillas_citadas).toEqual([expect.objectContaining({ tipo: 'complementaria' })]);
  });
});
