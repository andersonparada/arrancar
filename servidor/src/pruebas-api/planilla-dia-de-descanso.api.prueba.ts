import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { PERMISOS_DE_PAGOS } from './planilla-pagos.soporte.js';
import { altaDeTrabajador, datosDePuesto } from './planilla-trabajadores.soporte.js';

/**
 * El día de descanso y el asueto de punta a punta (PL-DESC-a): Semana Santa de 2026 (jueves, viernes y sábado) con un
 * jornal de Q100 en actividad agrícola y el mínimo de Q124.64. Cada cifra de la decisión se prueba en el dominio.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;

const CLAVE = '/api/configuracion/planilla.septimo.permiso_con_goce_acredita';
/** La quinta semana desde el 2 de marzo de 2026: del 30 de marzo al 5 de abril. */
const SEMANA_SANTA = 4;
const FUENTE = 'Acuerdo de prueba del descanso';

const quitarCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);

beforeAll(async () => {
  await quitarCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Descanso',
    usuario: 'propietariodescanso',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '100' });
});

afterAll(quitarCifra);

interface Recibo {
  lineas: { codigo: string; monto: string; cantidad: string | null }[];
  avisos: { codigo: string; detalle: string | null }[];
}

async function pedir(ruta: string, datos: object) {
  const respuesta = await cuenta.propietario.post(ruta, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

/** Una persona con jornal de Q150 en un grupo y otro grupo al que pasará. */
async function dosGrupos() {
  const puesto = await pedir('/api/planilla/puestos', datosDePuesto(901, { salarioBase: '150' }));
  const puestoId: string = puesto.id;
  const origen = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  const destino = await prepararPlanilla(cuenta, { condicion: { puestoId } });
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Descanso',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  return { origen: { ...origen, conceptos: escenario.conceptos }, destino, puestoId };
}

async function registrarYCalcular(planillaId: string, novedades: object[]) {
  await pedir(`${RUTA_DE_PLANILLAS}/${planillaId}/novedades`, { novedades });
  await pedir(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
}

async function planillaAprobada(deGrupo: EscenarioDePlanilla, novedades: object[]): Promise<string> {
  const { id } = await crearPlanillaDeLaSemana(cuenta, deGrupo, 1);
  await registrarYCalcular(id, novedades);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, {});
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return id;
}

/** El monto y los días del séptimo del recibo, y su bonificación. */
async function septimoDe(planillaId: string) {
  const recibo: Recibo = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo[0];
  const de = (codigo: string) => recibo.lineas.find((linea) => linea.codigo === codigo);
  return [de('SEPTIMO')?.monto, de('SEPTIMO')?.cantidad, de('BONIF_INCENTIVO')?.monto];
}

describe('séptimo en Semana Santa por API', () => {
  it('3 días y 3 asuetos pagan el séptimo completo, con los asuetos al mínimo', async () => {
    const planilla = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA_SANTA)).id;
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla}`;
    expect(semana(SEMANA_SANTA).desde).toBe('2026-03-30');
    const novedades = ['2026-03-30', '2026-03-31', '2026-04-01'].map((fecha) => novedadDeDias(escenario, fecha));
    expect((await cuenta.propietario.post(`${ruta}/novedades`, { novedades })).estado).toBe(201);
    const calculo = await cuenta.propietario.post(`${ruta}/calcular`, {});
    expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);

    const recibo: Recibo = (await cuenta.propietario.get(`${ruta}/recibos`)).cuerpo[0];
    const de = (codigo: string) => recibo.lineas.filter((linea) => linea.codigo === codigo);

    expect(de('ASUETO').map(({ monto }) => monto)).toEqual(['124.64', '124.64', '124.64']);
    expect(de('SEPTIMO').map(({ monto, cantidad }) => [monto, cantidad])).toEqual([['124.64', '6.00']]);
    expect(recibo.avisos.filter(({ codigo }) => codigo === 'asueto_al_minimo').map(({ detalle }) => detalle)).toEqual([
      '2026-04-02',
      '2026-04-03',
      '2026-04-04',
    ]);
  });

  it('tras cambiar de grupo a media semana, la complementaria paga la diferencia del séptimo', async () => {
    const { origen, destino, puestoId } = await dosGrupos();
    const cambio = { ...altaDeTrabajador(destino, { condicion: { puestoId } }).condicion, vigenteDesde: '2026-03-12' };
    await pedir(`/api/planilla/trabajadores/${origen.trabajadorId}/condiciones`, cambio);

    const permiso = { clase: 'ausencia', motivoDeAusencia: 'permiso_con_goce', conceptoId: null };
    const miercoles = { ...novedadDeDias(origen, '2026-03-11'), ...permiso };
    const primera = await planillaAprobada(origen, [
      ...['2026-03-09', '2026-03-10'].map((fecha) => novedadDeDias(origen, fecha)),
      miercoles,
    ]);
    const jueves = ['2026-03-12', '2026-03-13'].map((fecha) => novedadDeDias(origen, fecha));
    const segunda = await planillaAprobada({ ...origen, grupoDePagoId: destino.grupoDePagoId }, jueves);
    const complementaria = (await pedir(`${RUTA_DE_PLANILLAS}/${segunda}/complementaria`, {})).id;
    await registrarYCalcular(complementaria, [novedadDeDias(origen, '2026-03-14')]);

    expect(await septimoDe(primera)).toEqual(['75.00', '3.00', expect.anything()]);
    expect(await septimoDe(segunda)).toEqual(['50.00', '2.00', expect.anything()]);
    // Q150 − Q125 y Q250 × (1 + 1/6) ÷ 30 de bonificación.
    expect(await septimoDe(complementaria)).toEqual(['25.00', '6.00', '9.72']);
  });

  it('cambiar la variable del permiso con goce exige el motivo', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });

    const sinMotivo = await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: false });
    const conMotivo = await entorno.soporte.put(CLAVE, { nivel: 'empresa', valor: false, motivo: 'Criterio propio' });

    expect(sinMotivo.estado).toBeGreaterThanOrEqual(400);
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBeLessThan(300);
  });
});
