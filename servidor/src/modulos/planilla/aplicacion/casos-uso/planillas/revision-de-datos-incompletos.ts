import { esAvisoDeDatosIncompletos } from '../../../dominio/calculo/prestacion-anual/avisos-de-la-prestacion.js';
import { esDePrestacionAnual } from '../../../dominio/datos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';

export interface PersonaConDatosIncompletos {
  trabajadorId: string;
  nombre: string;
  /** Los códigos de lo que le falta. */
  avisos: string[];
}

/**
 * Las personas cuyo recibo se calculó con datos incompletos, por los avisos guardados: es lo que se está por aprobar.
 * Corre dentro de la unidad de trabajo.
 */
export async function datosIncompletosDe(
  { consultasDeRecibos }: Pick<DependenciasDeCalculo, 'consultasDeRecibos'>,
  { id, tipo }: Readonly<PropiedadesDePlanilla>,
): Promise<PersonaConDatosIncompletos[]> {
  if (!esDePrestacionAnual(tipo)) return [];
  const recibos = await consultasDeRecibos.listar(id.valor);
  return recibos.flatMap(({ trabajadorId, nombreDelTrabajador: nombre, avisos }) => {
    const faltan = avisos.filter(esAvisoDeDatosIncompletos).map(({ codigo }) => codigo);
    return faltan.length > 0 ? [{ trabajadorId, nombre, avisos: faltan }] : [];
  });
}
