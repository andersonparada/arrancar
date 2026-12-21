import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import {
  altaDeTrabajador,
  datosDePuesto,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

/**
 * §26.2 punto 3: el finiquito mide los períodos cerrados con el salario de cada fecha aunque la persona haya cambiado de
 * localidad dentro de la misma relación y quien calcula solo vea la nueva.
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let nueva: EscenarioDeTrabajadores;
let antigua: EscenarioDeTrabajadores;
let trabajadorId: string;
let condicionId: string;
let limitado: ClienteApi;
let aprobador: ClienteApi;

const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito cadena de condiciones';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const puestoDeSueldo = (n: number, salario: string) =>
  datosDePuesto(n, {
    actividad: 'no_agricola',
    tipoDePago: 'sueldo',
    salarioBase: salario,
    unidadDelSalario: 'mes',
    destinoDelCosto: 'administracion',
    claseDeTrabajo: 'intelectual',
    naturalezaDeLaLabor: 'permanente',
  });

/** La condición vieja queda en la localidad antigua hasta fin de 2025 y la nueva sigue con más sueldo en la localidad nueva. */
async function partirLaCondicion(): Promise<void> {
  await comoPropietario(`update planilla.relaciones_laborales set localidad_id = $2 where trabajador_id = $1`, [
    trabajadorId,
    nueva.localidadId,
  ]);
  await comoPropietario(`update planilla.trabajadores set localidad_id = $2 where id = $1`, [
    trabajadorId,
    nueva.localidadId,
  ]);
  await comoPropietario(
    `update planilla.condiciones set vigente_hasta = '2025-12-31', localidad_id = $2, grupo_de_pago_id = $3 where id = $1`,
    [condicionId, antigua.localidadId, antigua.grupoDePagoId],
  );
  await comoPropietario(
    `insert into planilla.condiciones
       select (jsonb_populate_record(null::planilla.condiciones, to_jsonb(c) || $2::jsonb)).*
         from planilla.condiciones c where c.id = $1`,
    [
      condicionId,
      JSON.stringify({
        id: crypto.randomUUID(),
        vigente_desde: '2026-01-01',
        vigente_hasta: null,
        localidad_id: nueva.localidadId,
        grupo_de_pago_id: nueva.grupoDePagoId,
        salario_base: '4500.00',
      }),
    ],
  );
}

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
    nombre: 'Finiquito cadena de condiciones',
    usuario: 'propietariofiniquitocadena',
    modulos: ['terceros', 'planilla'],
  });
  nueva = await prepararEscenario(cuenta);
  antigua = await prepararEscenario(cuenta);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', puestoDeSueldo(91, '3000'));
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador(
      { ...antigua, puestoId: puesto.cuerpo.id },
      { relacion: { fechaDeInicio: '2025-01-15', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } },
    ),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  trabajadorId = alta.cuerpo.trabajador.id;
  condicionId = alta.cuerpo.condiciones[0].id;
  await partirLaCondicion();
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De cadena',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  limitado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Limitado',
    apellidos: 'De cadena',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.calcular',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver',
    ],
  });
  const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
  await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [nueva.localidadId] });
});

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

const computos = (planillaId: string) =>
  comoPropietario<{ prestacion: string; periodo: string | null; calculado: string; salario: string | null }>(
    `select c.prestacion, c.periodo_de_prestacion::text as periodo, c.calculado::text, c.salario_usado::text as salario
       from planilla.computos_de_finiquito c join planilla.recibos r on r.id = c.recibo_id
      where r.planilla_id = $1 order by c.prestacion, c.periodo_de_prestacion`,
    [planillaId],
  );

describe('finiquito de quien cambió de localidad dentro de la misma relación', () => {
  it('quien solo ve la localidad nueva obtiene los mismos cómputos que quien ve todo', async () => {
    const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: FIN,
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const ordinaria = await crearPlanillaDeLaSemana(cuenta, { ...nueva, trabajadorId } as never, 0);
    expect((await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/calcular`, {})).estado).toBe(200);
    expect((await aprobador.post(`${RUTA_DE_PLANILLAS}/${ordinaria.id}/aprobar`, MOTIVO)).estado).toBe(200);
    const finiquito = (
      await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
        grupoDePagoId: nueva.grupoDePagoId,
        desde: FIN,
        hasta: FIN,
      })
    ).cuerpo;

    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const clave = '/api/configuracion/planilla.finiquito.periodo_anterior';
    const fijada = await entorno.soporte.put(clave, { nivel: 'empresa', valor: 'siempre', motivo: 'Prueba' });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);
    const parcial = await limitado.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/calcular`, {});
    expect(parcial.estado, JSON.stringify(parcial.cuerpo)).toBe(200);
    const deQuienVeUnaLocalidad = await computos(finiquito.id);
    const completo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquito.id}/calcular`, {});
    expect(completo.estado, JSON.stringify(completo.cuerpo)).toBe(200);
    const deTodos = await computos(finiquito.id);

    expect(deTodos.length).toBeGreaterThan(0);
    expect(deQuienVeUnaLocalidad).toEqual(deTodos);
    const cerrado = deTodos.find(({ prestacion, periodo }) => prestacion === 'bono_14' && periodo === '2024-07-01');
    expect(cerrado?.salario, JSON.stringify(deTodos)).toBe('1372.60');
    await entorno.soporte.delete(`${clave}?nivel=empresa&motivo=Prueba`);
  });
});
