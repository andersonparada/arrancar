/** Escenarios de PL-8d (§37.18): una persona con una condonación o un reintegro pendiente que se termina. */
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, planillaConDias, prestamoDe } from './planilla-descuentos.soporte.js';
import { PERMISOS_DE_PAGOS, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, semana, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, datosDePuesto } from './planilla-trabajadores.soporte.js';

export const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
export const BAJO_MINIMO = { motivoBajoMinimo: 'Jornal de prueba bajo el mínimo' };
export const CONFIRMACIONES = { confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true };
export const AVISO_PENDIENTE = 'descuentos_pendientes_al_terminar';

export type TipoPendiente = 'condonacion' | 'reintegro';

/** El día `dias` después del lunes de la semana `n`. */
export const diaDe = (n: number, dias: number) =>
  new Date(Date.parse(semana(n).desde) + dias * 86_400_000).toISOString().slice(0, 10);

export async function prepararCuenta(entorno: EntornoApi, usuario: string) {
  const cuenta = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos: ['terceros', 'planilla'] });
  for (const [clave, valor] of [
    ['planilla.anticipos.separacion_de_funciones', 'avisar'],
    ['planilla.provisiones.indemnizacion', 'ninguna'],
  ] as const) {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave, valor });
  }
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(700, { salarioBase: '300' }));
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'Terminaciones',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar', 'planilla.planillas.anular'],
  });
  return {
    entorno,
    cuenta,
    aprobador,
    puestoId: puesto.cuerpo.id as string,
    terminaciones: 0,
    quienes: [] as ClienteApi[],
  };
}

export type Contexto = Awaited<ReturnType<typeof prepararCuenta>>;

export const escenarioNuevo = ({ cuenta, puestoId }: Contexto) => prepararPlanilla(cuenta, { condicion: { puestoId } });

export async function calcular({ cuenta }: Contexto, planillaId: string): Promise<void> {
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** La persona del escenario va sin IGSS: con la empresa inscrita, aprobar pide decir por qué. */
const MOTIVOS_AL_APROBAR = { ...BAJO_MINIMO, motivoSinIgss: 'Persona de prueba sin afiliación' };

export const pedirAprobacion = ({ aprobador }: Contexto, planillaId: string, motivos: object = {}) =>
  aprobador.post(`${RUTA_DE_PLANILLAS}/${planillaId}/aprobar`, { ...MOTIVOS_AL_APROBAR, ...motivos });

export async function aprobar(contexto: Contexto, planillaId: string, motivos: object = {}): Promise<void> {
  const respuesta = await pedirAprobacion(contexto, planillaId, motivos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function calcularYAprobar(contexto: Contexto, planillaId: string): Promise<string> {
  await calcular(contexto, planillaId);
  await aprobar(contexto, planillaId);
  return planillaId;
}

export const ordinariaAprobada = async (contexto: Contexto, escenario: EscenarioDePlanilla, n: number) =>
  calcularYAprobar(contexto, await planillaConDias(contexto.cuenta, { escenario, semana: n }));

/**
 * Una persona con una condonación o un reintegro registrado antes de terminar. La semana 0 ya está aprobada en el
 * reintegro (es lo que se devuelve); la novedad nace con la fecha de hoy.
 */
export async function conPendiente(contexto: Contexto, tipo: TipoPendiente, antes?: number[]) {
  const escenario = await escenarioNuevo(contexto);
  const { propietario } = contexto.cuenta;
  const clase = tipo === 'condonacion' ? 'deuda_con_el_patrono' : 'prestamo_de_tercero';
  const { id } = await crearDescuento(propietario, prestamoDe(escenario, { clase, cuota: '40.00' }));
  for (const n of antes ?? (tipo === 'reintegro' ? [0] : [])) await ordinariaAprobada(contexto, escenario, n);
  const respuesta =
    tipo === 'condonacion'
      ? await propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/terminar`, { motivo: 'Se le perdona la deuda' })
      : await propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/reintegros`, {
          monto: '20.00',
          motivo: 'Se descontó de más en la planilla',
        });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  const ids = (await novedadesDe(escenario.trabajadorId)).map((novedad) => novedad.id);
  expect(ids).toHaveLength(tipo === 'condonacion' ? 2 : 1);
  return { escenario, descuentoId: id, ids };
}

export type Caso = Awaited<ReturnType<typeof conPendiente>>;

export const novedadesDe = (trabajadorId: string) =>
  comoPropietario<{ id: string; fecha: string; planilla: string | null }>(
    `select id, fecha::text as fecha, planilla_id as planilla from planilla.novedades
      where trabajador_id = $1 and origen = 'descuentos' and estado = 'vigente' order by id`,
    [trabajadorId],
  );

export const fechasDe = async (trabajadorId: string) => [
  ...new Set((await novedadesDe(trabajadorId)).map((novedad) => novedad.fecha)),
];

/** La novedad se paga una sola vez, en la planilla indicada. */
export async function pagadaUnaVez({ ids }: Caso, planillaId: string): Promise<void> {
  const lineas = await comoPropietario<{ novedad: string; planilla: string }>(
    `select l.novedad_id as novedad, r.planilla_id as planilla from planilla.lineas_de_recibo l
       join planilla.recibos r on r.id = l.recibo_id and r.vigente where l.novedad_id = any($1)`,
    [ids],
  );
  expect(lineas.map(({ novedad }) => novedad).sort()).toEqual([...ids].sort());
  expect(new Set(lineas.map(({ planilla }) => planilla))).toEqual(new Set([planillaId]));
}

const letras = (n: number) => `${'abcdefghij'[Math.floor(n / 10)]}${'abcdefghij'[n % 10]}`;

/** Termina con un usuario nuevo cada vez: el límite de terminaciones por minuto es por usuario. */
export async function quienTermina(contexto: Contexto) {
  const turno = contexto.terminaciones++;
  const actual = contexto.quienes.at(-1);
  if (actual && turno % 8 !== 0) return actual;
  const usuario = await crearUsuarioConPermisos(contexto.entorno, contexto.cuenta, {
    nombres: `Termina ${letras(turno)}`,
    apellidos: 'Relaciones',
    permisos: [
      'planilla.trabajadores.ver',
      'planilla.trabajadores.editar',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
      'planilla.montos.ver',
    ],
  });
  contexto.quienes.push(usuario);
  return usuario;
}

export async function terminar(contexto: Contexto, escenario: EscenarioDePlanilla, fechaDeFin: string) {
  const usuario = await quienTermina(contexto);
  const respuesta = await usuario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/terminar`, {
    ...CONFIRMACIONES,
    fechaDeFin,
    causaDeFin: 'fin_de_plazo_u_obra',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { avisosDeLaTerminacion: string[] };
}

export async function recontratar({ cuenta, puestoId }: Contexto, escenario: EscenarioDePlanilla, desde: string) {
  const alta = altaDeTrabajador(escenario, { condicion: { puestoId } });
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/relaciones`, {
    relacion: { ...alta.relacion, fechaDeInicio: desde },
    condicion: alta.condicion,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function finiquito(
  { cuenta }: Contexto,
  escenario: EscenarioDePlanilla,
  rango: { desde: string; hasta: string },
): Promise<string> {
  const creado = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
    grupoDePagoId: escenario.grupoDePagoId,
    ...rango,
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}
