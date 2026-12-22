import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { prepararEscenario } from './planilla-trabajadores.soporte.js';

/**
 * PL-8f, segunda revisión (2026-12-21): quien aprueba un finiquito puede no ver la localidad del embargo (se le cambia a
 * mano, como si la persona se hubiera movido); con
 * `al_terminar_la_relacion = terminar` la aprobación pasa y la auditoría guarda el embargo como estaba antes (vigente).
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let localidadDelEmbargo: string;
let completo: ClienteApi;
let soloLocalidadA: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba terminar embargos con alcance';
const PERMISOS = [
  'planilla.planillas.ver',
  'planilla.planillas.aprobar',
  'planilla.montos.ver',
  'planilla.embargos.ver',
  'planilla.descuentos.ver',
  'planilla.grupos-de-pago.ver-todos',
];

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
    nombre: 'Terminar embargos alcance',
    usuario: 'propietarioterminaralcance',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const otra = await prepararEscenario(cuenta);
  localidadDelEmbargo = otra.localidadId;
  completo = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadora',
    apellidos: 'Completa',
    permisos: [...PERMISOS, 'empresas.localidades.ver-todas'],
  });
  soloLocalidadA = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobadorsolo',
    apellidos: 'De la localidad A',
    permisos: [...PERMISOS, 'empresas.localidades.ver'],
  });
  const id = (await soloLocalidadA.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${id}`, {
    localidadIds: [escenario.localidadId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.embargos.al_terminar_la_relacion',
    valor: 'terminar',
  });
  await liquidarALaPersona();
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

async function liquidarALaPersona(): Promise<void> {
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${escenario.trabajadorId}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: FIN,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await completo.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

describe('aprobar un finiquito cuyo embargo está en otra localidad', () => {
  it('pasa aunque quien aprueba no vea el embargo, y la auditoría trae su estado vigente de antes', async () => {
    const embargo = await crearDescuento(
      cuenta.propietario,
      embargoDe(escenario, {
        clase: 'embargo_alimentos',
        enLaLiquidacion: 'hasta_el_limite',
        montoTotal: '9000.00',
      }),
    );
    await comoPropietario('update planilla.descuentos_programados set localidad_id = $1 where id = $2', [
      localidadDelEmbargo,
      embargo.id,
    ]);
    expect((await soloLocalidadA.get(`${RUTA_DE_DESCUENTOS}/${embargo.id}`)).estado).toBe(404);
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/calcular`, {});

    const aprobada = await soloLocalidadA.post(`${RUTA_DE_PLANILLAS}/${creada.cuerpo.id}/aprobar`, MOTIVO);

    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const visto = (await cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${embargo.id}`)).cuerpo;
    expect(visto).toMatchObject({ estado: 'terminado', terminadoPor: 'fin_de_la_relacion' });
    const auditado = await comoPropietario<{ anterior: { estado: string; clase: string } }>(
      "select anterior from core.auditoria where recurso = 'planilla.descuentos' and accion = 'cerrar' and registro_id = $1",
      [embargo.id],
    );
    expect(auditado).toHaveLength(1);
    expect(auditado[0]!.anterior).toMatchObject({ estado: 'vigente', clase: 'embargo_alimentos' });
    // La foto es el DTO completo (PL-8f): lo descontado, el saldo y los datos de la orden, no solo el estado.
    expect(Object.keys(auditado[0]!.anterior)).toEqual(
      expect.arrayContaining([
        'descontado',
        'saldo',
        'juzgado',
        'expediente',
        'beneficiarioTerceroId',
        'enLaLiquidacion',
      ]),
    );
  });
});
