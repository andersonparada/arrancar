import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { funcionInterna } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { ordinaria } from './planilla-finiquito-dos-relaciones.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { PERIODO_DEL_BONO, RUTA_DEL_BONO, FECHA_DE_PAGO } from './planilla-bono-14.soporte.js';

/** PL-20c-2: la planilla de Bono 14 de quien solo ve un grupo, con traslados cruzados que dejan el mismo número. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
let encargado: ClienteApi;
let otroGrupoId: string;
let quienSale: string;

async function otroGrupo(): Promise<string> {
  const grupo = await contabilidad.cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'OTRO',
    nombre: 'Otro grupo',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  expect(grupo.estado, JSON.stringify(grupo.cuerpo)).toBe(201);
  return grupo.cuerpo.id as string;
}

async function cambiarDeGrupo(trabajadorId: string, grupoDePagoId: string, vigenteDesde: string): Promise<void> {
  const { cuenta, escenario } = contabilidad;
  const { condicion } = altaDeTrabajador(escenario, { condicion: { grupoDePagoId } });
  const respuesta = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/condiciones`, {
    ...condicion,
    vigenteDesde,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

async function otraPersona(): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const propia = { ...escenario, terceroId: await nuevaPersona(cuenta) };
  const alta = await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(propia));
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  return alta.cuerpo.trabajador.id as string;
}

const delGrupo = async (cliente: ClienteApi) => {
  const resumen = await cliente.get(`${RUTA_DEL_BONO}/${PERIODO_DEL_BONO}`);
  expect(resumen.estado, JSON.stringify(resumen.cuerpo)).toBe(200);
  const grupos = resumen.cuerpo.grupos as { grupoDePagoId: string; fueraDeAlcance: boolean; personas: unknown[] }[];
  return grupos.find(({ grupoDePagoId }) => grupoDePagoId === contabilidad.escenario.grupoDePagoId)!;
};

beforeAll(async () => {
  contabilidad = await prepararContabilidadDePlanilla(entorno, { nombre: 'Alcance Bono', usuario: 'alcancebono' });
  const { cuenta, escenario } = contabilidad;
  await ordinaria(contabilidad, 0);
  otroGrupoId = await otroGrupo();
  // Al cierre del período estaba en el otro grupo; antes y hoy, en el del encargado.
  quienSale = escenario.trabajadorId;
  await cambiarDeGrupo(quienSale, otroGrupoId, '2026-06-01');
  await cambiarDeGrupo(quienSale, escenario.grupoDePagoId, '2026-07-06');
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Del bono',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.crear',
      'planilla.planillas.calcular',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver',
      'empresas.localidades.ver-todas',
    ],
  });
  const id = (await encargado.get('/api/sesion')).cuerpo.usuario.id as string;
  const acceso = await cuenta.propietario.put(`/api/planilla/grupos-de-pago/accesos/${id}`, {
    grupoIds: [escenario.grupoDePagoId],
  });
  expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);
});

describe('el Bono 14 de quien no ve a todos', () => {
  it('con dos traslados cruzados no lo prepara, aunque las cantidades coincidan', async () => {
    // La segunda persona estaba al cierre en el grupo del encargado y hoy está en el otro.
    await cambiarDeGrupo(await otraPersona(), otroGrupoId, '2026-07-06');

    const grupo = await delGrupo(encargado);
    const preparado = await encargado.post(RUTA_DEL_BONO, { periodo: PERIODO_DEL_BONO, fechaDePago: FECHA_DE_PAGO });

    expect(grupo).toMatchObject({ fueraDeAlcance: true, personas: [] });
    expect(preparado.cuerpo.error.codigo).toBe('planilla_fuera_de_alcance');
  });

  it('quien ve todos los grupos sí lo ve completo', async () => {
    const grupo = await delGrupo(contabilidad.cuenta.propietario);

    expect(grupo.fueraDeAlcance).toBe(false);
    expect(grupo.personas).toHaveLength(1);
  });
});

describe('sin ordinaria aprobada tras cambiar de grupo', () => {
  const sinAprobar = (trabajadorId: string) =>
    funcionInterna(
      contabilidad.cuenta.empresaId,
      `select count(*)::int as r from planilla.sin_ordinaria_aprobada(array[$1]::uuid[], $2::date, $3::date)`,
      [trabajadorId, '2026-03-02', '2026-03-08'],
    );

  it('mira las ordinarias del grupo en que estuvo cada día', async () => {
    const trabajadorId = await otraPersona();
    const antes = await sinAprobar(trabajadorId);
    await cambiarDeGrupo(trabajadorId, otroGrupoId, '2026-03-05');

    expect([antes, await sinAprobar(trabajadorId)]).toEqual([0, 1]);
  });
});
