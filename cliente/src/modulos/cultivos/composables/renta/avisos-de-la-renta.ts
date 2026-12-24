import type { AvisoDeAsignacion } from '../../servicios/asignaciones.api';

const DE_LA_CUENTA: ReadonlyArray<AvisoDeAsignacion['codigo']> = ['cuenta_de_la_renta', 'cosecha_repartida_por_area'];

/**
 * La cuenta del contrato es el respaldo ante el dueño de la tierra: se deja a la vista hasta que se cierre. Los demás
 * avisos son pasajeros.
 */
export function separarAvisosDeRenta(avisos: AvisoDeAsignacion[]) {
  const esDeLaCuenta = ({ codigo }: AvisoDeAsignacion) => DE_LA_CUENTA.includes(codigo);
  return { cuenta: avisos.filter(esDeLaCuenta), pasajeros: avisos.filter((aviso) => !esDeLaCuenta(aviso)) };
}
