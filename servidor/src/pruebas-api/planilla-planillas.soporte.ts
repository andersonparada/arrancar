import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  datosDePuesto,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

export const RUTA_DE_PLANILLAS = '/api/planilla/planillas';
export const RUTA_DE_NOVEDADES = '/api/planilla/novedades';

/** Lo que las pruebas de planillas y novedades necesitan: una persona con jornal diurno y los conceptos de cada clase. */
export interface EscenarioDePlanilla extends EscenarioDeTrabajadores {
  trabajadorId: string;
  relacionId: string;
  condicionId: string;
  conceptos: { jornal: string; horasExtra: string; destajo: string; bono: string };
}

/** La semana `n` (0 es la del 2 al 8 de marzo de 2026) de un grupo semanal con ancla el lunes 5 de enero. */
export function semana(n: number): { desde: string; hasta: string } {
  const lunes = new Date(Date.UTC(2026, 2, 2 + 7 * n));
  const domingo = new Date(Date.UTC(2026, 2, 8 + 7 * n));
  return { desde: lunes.toISOString().slice(0, 10), hasta: domingo.toISOString().slice(0, 10) };
}

/** Los asuetos de ley de marzo de 2026 a marzo de 2027: un día común anotado en ellos no deja aprobar (BONI-1). */
const ASUETOS = new Set([
  ...['2026-04-02', '2026-04-03', '2026-05-01', '2026-06-29', '2026-09-15', '2026-10-19'],
  ...['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'],
]);

/** Del lunes al viernes de la semana `n`, sin los asuetos: lo que se puede anotar como día común y aprobar. */
export function fechasHabiles(n: number): string[] {
  const lunes = Date.parse(semana(n).desde);
  return [0, 1, 2, 3, 4]
    .map((dia) => new Date(lunes + dia * 86_400_000).toISOString().slice(0, 10))
    .filter((fecha) => !ASUETOS.has(fecha));
}

/** La semana del escenario (`semana(n)`) que cubre hoy en Guatemala, sea del año que sea. */
export function semanaDeHoy(): number {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());
  return Math.floor((Date.parse(hoy) - Date.parse(semana(0).desde)) / (7 * 86_400_000));
}

/** Los conceptos de ley (se siembran al listar) y uno de monto fijo para las novedades de monto. */
async function conceptosDeLaEmpresa(cuenta: CuentaDePrueba): Promise<EscenarioDePlanilla['conceptos']> {
  const lista = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  const idDe = (codigo: string) => lista.find((concepto) => concepto.codigo === codigo)!.id;
  const bono = await cuenta.propietario.post('/api/planilla/conceptos', {
    codigo: 'BONO_UNICO',
    nombre: 'Bono único',
    nombreEnRecibo: null,
    tipo: 'ingreso',
    naturaleza: 'bonificacion_voluntaria',
    formaDeCalculo: 'monto_fijo',
    referenciaDeProductividad: null,
    valor: '100',
    proporcional: true,
    baseDePorcentaje: null,
    conceptosBaseIds: [],
    unidad: null,
    ordenEnRecibo: 500,
    imprimir: true,
    activo: true,
  });
  return { jornal: idDe('JORNAL'), horasExtra: idDe('HORAS_EXTRA'), destajo: idDe('DESTAJO'), bono: bono.cuerpo.id };
}

/** Un puesto de jornal con otro jornal diario: sirve para quien gana más que el mínimo. */
async function puestoConJornal(cuenta: CuentaDePrueba, jornal: string): Promise<string> {
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(900, { salarioBase: jornal }));
  if (puesto.estado !== 201) throw new Error(`Puesto: ${puesto.estado} ${JSON.stringify(puesto.cuerpo)}`);
  return puesto.cuerpo.id;
}

/** Una localidad, un grupo semanal, un puesto de jornal diurno y un trabajador que empieza el lunes 2 de marzo de 2026. */
export async function prepararPlanilla(
  cuenta: CuentaDePrueba,
  cambiosDelAlta: Parameters<typeof altaDeTrabajador>[1] & { jornalDelPuesto?: string } = {},
): Promise<EscenarioDePlanilla> {
  const escenario = await prepararEscenario(cuenta);
  const { jornalDelPuesto, ...cambios } = cambiosDelAlta;
  const puestoId = jornalDelPuesto ? await puestoConJornal(cuenta, jornalDelPuesto) : undefined;
  const condicion = puestoId ? { ...cambios.condicion, puestoId } : cambios.condicion;
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador(escenario, { ...cambios, condicion }),
  );
  if (alta.estado !== 201) throw new Error(`Trabajador: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return {
    ...escenario,
    trabajadorId: alta.cuerpo.trabajador.id,
    relacionId: alta.cuerpo.relaciones[0].id,
    condicionId: alta.cuerpo.condiciones[0].id,
    conceptos: await conceptosDeLaEmpresa(cuenta),
  };
}

/**
 * La empresa decide no completar el salario mínimo: las pruebas que miden otra cosa con jornales bajo el mínimo dicen así
 * sus cifras, como antes de los complementos (PL-DIA-2a). El complemento tiene sus propias pruebas.
 */
export async function apagarElComplemento(entorno: EntornoApi, cuenta: CuentaDePrueba): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  const respuesta = await entorno.soporte.put('/api/configuracion/planilla.minimo.complemento', {
    nivel: 'empresa',
    valor: 'apagado',
    motivo: 'La prueba mide el cálculo sin complementos',
  });
  if (respuesta.estado !== 204) throw new Error(`Complemento: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
}

/** Crea la planilla de una semana del grupo del escenario y devuelve su cuerpo. */
export async function crearPlanillaDeLaSemana(cuenta: CuentaDePrueba, escenario: EscenarioDePlanilla, n: number) {
  const respuesta = await cuenta.propietario.post(RUTA_DE_PLANILLAS, {
    grupoDePagoId: escenario.grupoDePagoId,
    ...semana(n),
  });
  if (respuesta.estado !== 201) throw new Error(`Planilla: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo as { id: string; numero: number; estado: string };
}

/** Una novedad de días del jornal de la persona. */
export const novedadDeDias = (escenario: EscenarioDePlanilla, fecha: string, cantidad = '1') => ({
  trabajadorId: escenario.trabajadorId,
  fecha,
  clase: 'dias',
  conceptoId: escenario.conceptos.jornal,
  cantidad,
});

/**
 * Inserta a mano un recibo vacío de la planilla (el cálculo llega con PL-5), como dueño de la base: sirve para probar
 * los disparadores y las llaves, que aplican a todos.
 */
export async function insertarReciboVacio(
  cuenta: CuentaDePrueba,
  datos: { escenario: EscenarioDePlanilla; planillaId: string; periodo: { desde: string; hasta: string } },
): Promise<string> {
  const { escenario, planillaId, periodo } = datos;
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into planilla.recibos (empresa_id, planilla_id, numero, anio, trabajador_id, relacion_id, condicion_id,
        grupo_de_pago_id, localidad_id, periodo_desde, periodo_hasta, tipo_de_planilla, afiliado_igss, cotiza_igss)
     select $1, $2, coalesce(max(numero), 0) + 1, 2026, $3, $4, $5, $6, $7, $8, $9, 'ordinaria', false, false
       from planilla.recibos where empresa_id = $1
     returning id`,
    [
      cuenta.empresaId,
      planillaId,
      escenario.trabajadorId,
      escenario.relacionId,
      escenario.condicionId,
      escenario.grupoDePagoId,
      escenario.localidadId,
      periodo.desde,
      periodo.hasta,
    ],
  );
  return fila!.id;
}
