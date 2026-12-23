import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bd } from '../modulos/core/base-datos/conexion.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoPostgres } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { compararConElMinimo } from '../modulos/planilla/dominio/calculo/finiquito/minimo-del-finiquito.js';
import { LectorDeOrdinarioDeLaVentanaDrizzle } from '../modulos/planilla/infraestructura/persistencia/lector-de-ordinario-de-la-ventana.drizzle.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/**
 * PL-8f, segunda revisión (2026-12-21): lo ordinario de la ventana del destajo se mide con el criterio de `minimo.ts`
 * (sin séptimos ni asuetos) y solo de recibos de planillas ordinarias aprobadas o pagadas, contra la base real.
 */
const entorno = usarEntornoApi();
const unidadDeTrabajo = new UnidadDeTrabajoPostgres(bd);
const lector = new LectorDeOrdinarioDeLaVentanaDrizzle();
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const SEIS_DIAS = [0, 1, 2, 3, 4, 5];
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let operador: Operador;
let aprobador: ClienteApi;
let jornalEnCentavos: number;

/** La semana `n` con seis jornales (lunes a sábado), calculada y, si se pide, aprobada. */
async function semanaDeSeisJornales(n: number, aprobar: boolean): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * n));
  const novedades = SEIS_DIAS.map((dia) =>
    novedadDeDias(escenario, new Date(lunes.getTime() + dia * 86_400_000).toISOString().slice(0, 10)),
  );
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
  if (!aprobar) return;
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const ventana = (fechaDeFin: string, dias: number) =>
  unidadDeTrabajo.ejecutar(operador, () => lector.de([{ trabajadorId: escenario.trabajadorId, fechaDeFin }], dias));

const FUENTE = 'Acuerdo de prueba ventana del destajo';

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Ventana del destajo',
    usuario: 'propietarioventanadestajo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De la ventana',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  operador = {
    empresaId: cuenta.empresaId,
    cuentaId: cuenta.cuentaId,
    usuarioId: (await aprobador.get('/api/sesion')).cuerpo.usuario.id,
    esSuperacceso: false,
    recursosAlcanceTotal: ['empresas.localidades', 'planilla.grupos-de-pago'],
  };
  await semanaDeSeisJornales(0, true);
  await semanaDeSeisJornales(1, false);
  const [jornales] = await comoPropietario<{ centavos: string }>(
    "select round(sum(l.monto) * 100) as centavos from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id join planilla.planillas p on p.id = r.planilla_id where r.trabajador_id = $1 and (l.origen = 'novedad' or l.fecha is not null) and p.estado = 'aprobada'",
    [escenario.trabajadorId],
  );
  jornalEnCentavos = Number(jornales!.centavos) / 6;
});

describe('lector del ordinario de la ventana del destajo', () => {
  it('suma los seis jornales con sus complementos, sin el séptimo, y los compara con el mínimo: no supera', async () => {
    const [complementos] = await comoPropietario<{ total: string }>(
      'select count(*) as total from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id where r.trabajador_id = $1 and l.fecha is not null',
      [escenario.trabajadorId],
    );
    expect(Number(complementos!.total)).toBeGreaterThan(0);
    const [recibo] = await comoPropietario<{ septimos: string }>(
      "select count(*) as septimos from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id where r.trabajador_id = $1 and l.origen = 'sistema' and l.tipo = 'ingreso' and l.monto > 0",
      [escenario.trabajadorId],
    );
    expect(Number(recibo!.septimos)).toBeGreaterThan(0);

    const delTrabajador = (await ventana('2026-03-15', 30)).get(escenario.trabajadorId);

    expect(delTrabajador).toMatchObject({
      dinero: Math.round(jornalEnCentavos * 6),
      especie: 0,
      diasTrabajados: '6.00',
    });
    // Los complementos se informan aparte: el tope de la especie se mide sobre el dinero sin ellos.
    expect(delTrabajador!.complementos).toBeGreaterThan(0);
    const condicion = { unidadDelSalario: null, salarioBase: null };
    const minimo = (diario: number) => ({ diario, mensual: diario * 30 });
    expect(compararConElMinimo(condicion, minimo(Math.round(jornalEnCentavos)), delTrabajador!)).toBe('no_supera');
    expect(compararConElMinimo(condicion, minimo(Math.round(jornalEnCentavos) - 1), delTrabajador!)).toBe('supera');
  });

  it('un recibo en borrador no entra aunque caiga en la ventana', async () => {
    const delTrabajador = (await ventana('2026-03-15', 30)).get(escenario.trabajadorId);

    expect(delTrabajador?.diasTrabajados).toBe('6.00');
  });

  it('los límites de la ventana: el último día del recibo entra y el siguiente no', async () => {
    expect((await ventana('2026-03-09', 2)).get(escenario.trabajadorId)?.diasTrabajados).toBe('6.00');
    expect((await ventana('2026-03-10', 2)).has(escenario.trabajadorId)).toBe(false);
    expect((await ventana('2026-02-28', 30)).has(escenario.trabajadorId)).toBe(false);
  });
});
