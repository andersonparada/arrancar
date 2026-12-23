import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { plazoDelAlta } from '../../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import type { PropiedadesDeCuadrilla } from '../../../dominio/cuadrillas/datos-de-cuadrilla.js';
import { JornadasAnterioresSinRepartir } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import { revisarPrimerDia } from '../../../dominio/cuadrillas/primer-dia.js';
import type { PersonaDelReparto } from '../../dto/jornada-de-cuadrilla.dto.js';
import type { PersonaDeAltaRapida, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { RECURSO_DE_TRABAJADORES } from '../trabajadores/dependencias-de-trabajadores.js';
import type { Operador } from './dependencias-de-jornadas.js';
import type { DependenciasDelReparto } from './dependencias-del-reparto.js';

/** Alguien de la lista, ya con su ficha (la tenía o se le dio de alta en este reparto). */
export type PersonaConFicha = PersonaDelReparto & {
  trabajadorId: string;
  altaEnElReparto: boolean;
  posibleDuplicado: boolean;
};

/** Quién puede dar de alta y cómo ve: lo decide el controlador con los permisos de la solicitud. */
export interface PermisosDelReparto {
  puedeDarDeAlta: boolean;
  vista: VistaDelTrabajador;
}

/** Lo que hace falta de cada persona de una lista para saber si hay que darla de alta. */
export interface PorDarDeAlta {
  trabajadorId?: string | undefined;
  personaNueva?: PersonaDeAltaRapida | undefined;
  primerDia?: string | undefined;
  motivoDelPrimerDia?: string | null | undefined;
}

export interface DatosDeLasAltas<Persona extends PorDarDeAlta> {
  asistentes: Persona[];
  cuadrilla: Readonly<PropiedadesDeCuadrilla>;
  /** La del trabajo que se anota. */
  fecha: string;
  permisos: PermisosDelReparto;
}

/** Con esto basta para dar de alta: lo usan el reparto de una jornada y El día de la cuadrilla. */
export type DependenciasDeLasAltas = Pick<
  DependenciasDelReparto,
  'altaRapida' | 'puestos' | 'politicas' | 'delReparto' | 'visibles' | 'auditoria'
>;

/** Una persona nueva con su posición en la lista y desde cuándo trabaja. */
interface Nueva {
  persona: PersonaDeAltaRapida;
  posicion: number;
  primerDia: string;
  motivo: string | null;
}

type Alta = { trabajadorId: string; posibleDuplicado: boolean };

/** @throws JornadasAnterioresSinRepartir si la empresa bloquea las altas habiendo jornadas anteriores pendientes. */
async function exigirSinJornadasAnteriores(
  { delReparto, politicas, visibles }: DependenciasDeLasAltas,
  operador: Operador,
  { cuadrilla, fecha }: DatosDeLasAltas<PorDarDeAlta>,
): Promise<void> {
  if ((await politicas.altasConJornadasAnteriores(operador)) !== 'bloquear') return;
  const anteriores = await delReparto.jornadasAnteriores(cuadrilla.id.valor, fecha);
  if (anteriores.length === 0) return;
  const seVen = await visibles.visibles(anteriores.map(({ jornadaId }) => jornadaId));
  const vistas = anteriores.filter(({ jornadaId }) => seVen.has(jornadaId));
  throw new JornadasAnterioresSinRepartir(
    vistas.map((j) => j.fecha),
    anteriores.length - vistas.length,
  );
}

function nuevasDe({ asistentes, cuadrilla, fecha }: DatosDeLasAltas<PorDarDeAlta>): Nueva[] {
  const { vigenteDesde } = cuadrilla;
  return asistentes.flatMap((asistente, posicion) => {
    if (!asistente.personaNueva) return [];
    const revisado = revisarPrimerDia({
      primerDia: asistente.primerDia,
      motivo: asistente.motivoDelPrimerDia,
      fechaDeLaJornada: fecha,
      cuadrillaVigenteDesde: vigenteDesde,
      posicion,
    });
    return [{ persona: asistente.personaNueva, posicion, primerDia: revisado.fecha, motivo: revisado.motivo }];
  });
}

/** El alta rápida de quienes empezaron el mismo día, con la localidad, el puesto y el grupo de la cuadrilla. */
async function darDeAltaDesde(
  { altaRapida, puestos }: DependenciasDeLasAltas,
  operador: Operador,
  { grupo, datos }: { grupo: Nueva[]; datos: DatosDeLasAltas<PorDarDeAlta> },
): Promise<Alta[]> {
  const { cuadrilla } = datos;
  const { localidadId, puestoId, grupoDePagoId } = cuadrilla;
  const { naturalezaDeLaLabor } = await puestos.obtener(puestoId!);
  const solicitud = {
    localidadId,
    puestoId: puestoId!,
    grupoDePagoId: grupoDePagoId!,
    fechaDeInicio: grupo[0]!.primerDia,
    ...plazoDelAlta(cuadrilla, naturalezaDeLaLabor),
    personas: grupo.map(({ persona }) => persona),
  };
  return altaRapida.ejecutar(operador, solicitud, datos.permisos.vista);
}

/** Un inicio anterior a la jornada queda en la auditoría con su motivo. */
async function auditarPrimerDia(
  { auditoria }: DependenciasDeLasAltas,
  fechaDeLaJornada: string,
  altas: Array<Nueva & Alta>,
): Promise<void> {
  for (const { trabajadorId, primerDia, motivo } of altas.filter((a) => a.motivo !== null)) {
    await auditoria.registrar({
      recurso: RECURSO_DE_TRABAJADORES,
      registroId: trabajadorId,
      accion: 'confirmar',
      anterior: { primerDiaTrabajado: primerDia, fechaDeLaJornada, motivo },
    });
  }
}

/** Una alta por cada primer día distinto: la relación de cada quien empieza cuando empezó a trabajar (CT arts. 18 y 19). */
async function darDeAltaPorDia(
  dependencias: DependenciasDeLasAltas,
  operador: Operador,
  { nuevas, datos }: { nuevas: Nueva[]; datos: DatosDeLasAltas<PorDarDeAlta> },
): Promise<Map<number, Alta>> {
  const fichas = new Map<number, Alta>();
  for (const primerDia of new Set(nuevas.map((n) => n.primerDia))) {
    const grupo = nuevas.filter((n) => n.primerDia === primerDia);
    const altas = await darDeAltaDesde(dependencias, operador, { grupo, datos });
    const conFicha = grupo.map((nueva, i) => ({ ...nueva, ...altas[i]! }));
    await auditarPrimerDia(dependencias, datos.fecha, conFicha);
    conFicha.forEach((alta) => fichas.set(alta.posicion, alta));
  }
  return fichas;
}

/**
 * Da de alta, con el mismo caso de uso del alta rápida y en la misma transacción, a quienes llegaron sin ficha, y pone a
 * cada persona de la lista su ficha.
 * @throws AccesoDenegado sin `planilla.trabajadores.crear`, JornadasAnterioresSinRepartir, PrimerDiaInvalido o
 *   MotivoDelPrimerDiaRequerido.
 */
export async function darDeAltaALasNuevas<Persona extends PorDarDeAlta>(
  dependencias: DependenciasDeLasAltas,
  operador: Operador,
  datos: DatosDeLasAltas<Persona>,
): Promise<(Persona & { trabajadorId: string; altaEnElReparto: boolean; posibleDuplicado: boolean })[]> {
  const hayNuevas = datos.asistentes.some(({ personaNueva }) => personaNueva);
  if (hayNuevas && !datos.permisos.puedeDarDeAlta) {
    throw new AccesoDenegado(
      'Para dar de alta a una persona al repartir necesita el permiso de registrar trabajadores.',
    );
  }
  if (hayNuevas) await exigirSinJornadasAnteriores(dependencias, operador, datos);
  const nuevas = nuevasDe(datos);
  const fichas = await darDeAltaPorDia(dependencias, operador, { nuevas, datos });
  return datos.asistentes.map((persona, posicion) => {
    const alta = fichas.get(posicion);
    return {
      ...persona,
      trabajadorId: alta?.trabajadorId ?? persona.trabajadorId!,
      altaEnElReparto: alta !== undefined,
      posibleDuplicado: alta?.posibleDuplicado ?? false,
    };
  });
}
