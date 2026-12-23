import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import { AsistentesSinCondicion, RepartoCambiado } from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { PersonaDelReparto } from '../../dto/jornada-de-cuadrilla.dto.js';
import type { PersonaDeAltaRapida, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import type { CondicionDelReparto } from '../../puertos/puertos-de-reparto.js';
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

/**
 * La condición de cada persona ese día. @throws AsistentesSinCondicion con los nombres de quienes no la tienen (o no se
 * ven).
 */
export async function condicionesDe(
  { delReparto }: DependenciasDelReparto,
  trabajadorIds: string[],
  fecha: string,
): Promise<Map<string, CondicionDelReparto>> {
  const condiciones = await delReparto.condicionesDeLaFecha(trabajadorIds, fecha);
  const sin = trabajadorIds.filter((id) => !condiciones.has(id));
  if (sin.length === 0) return condiciones;
  const nombres = await delReparto.nombres(sin);
  throw new AsistentesSinCondicion(sin.map((id) => nombres.get(id) ?? 'una persona que usted no ve'));
}

/** Las nuevas entran con lo de la cuadrilla; su relación empieza el día que trabajaron (CT arts. 18 y 19). */
function solicitudDeAlta(cuadrilla: Cuadrilla, fecha: string, personas: PersonaDeAltaRapida[]) {
  const { localidadId, puestoId, grupoDePagoId, vigenteHasta, descripcionDelHecho } = cuadrilla.instantanea();
  return {
    localidadId,
    puestoId: puestoId!,
    grupoDePagoId: grupoDePagoId!,
    fechaDeInicio: fecha,
    fechaDeFinEstimada: vigenteHasta,
    descripcionDelHecho,
    personas,
  };
}

/**
 * Da de alta, con el mismo caso de uso del alta rápida y en la misma transacción, a quienes llegaron sin ficha: entran
 * con la localidad, el puesto y el grupo de la cuadrilla, y su relación empieza el día que trabajaron.
 * @throws AccesoDenegado sin `planilla.trabajadores.crear`.
 */
export async function darDeAltaALasNuevas(
  { altaRapida }: DependenciasDelReparto,
  operador: Operador,
  datos: { asistentes: PersonaDelReparto[]; cuadrilla: Cuadrilla; fecha: string; permisos: PermisosDelReparto },
): Promise<PersonaConFicha[]> {
  const { asistentes, cuadrilla, fecha, permisos } = datos;
  const nuevas = asistentes.flatMap(({ personaNueva }) => (personaNueva ? [personaNueva] : []));
  if (nuevas.length > 0 && !permisos.puedeDarDeAlta) {
    throw new AccesoDenegado(
      'Para dar de alta a una persona al repartir necesita el permiso de registrar trabajadores.',
    );
  }
  const altas =
    nuevas.length === 0
      ? []
      : await altaRapida.ejecutar(operador, solicitudDeAlta(cuadrilla, fecha, nuevas), permisos.vista);
  return conSuFicha(asistentes, altas);
}

/** Pone a cada persona nueva la ficha que le creó el alta, en el mismo orden en que se mandaron. */
function conSuFicha(
  asistentes: PersonaDelReparto[],
  altas: Array<{ trabajadorId: string; posibleDuplicado: boolean }>,
): PersonaConFicha[] {
  let siguiente = 0;
  return asistentes.map((persona) => {
    const alta = persona.personaNueva ? altas[siguiente++] : undefined;
    return {
      ...persona,
      trabajadorId: alta?.trabajadorId ?? persona.trabajadorId!,
      altaEnElReparto: alta !== undefined,
      posibleDuplicado: alta?.posibleDuplicado ?? false,
    };
  });
}

/** Con las personas bloqueadas se relee: si alguien cambió de grupo mientras tanto, se vuelve a intentar. */
export function exigirQueNadieCambiara(
  antes: Map<string, CondicionDelReparto>,
  ahora: Map<string, CondicionDelReparto>,
): void {
  for (const [trabajadorId, condicion] of antes) {
    if (ahora.get(trabajadorId)?.grupoDePagoId !== condicion.grupoDePagoId) throw new RepartoCambiado();
  }
}
