import type { Convencion } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import type { ConceptoAsignado, TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto, por } from './fraccion.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { valorPactado } from './tarifas.js';

/** El concepto con que se paga el día del jornalero: el salario por día de su condición. */
const esElJornal = ({ concepto }: ConceptoAsignado): boolean =>
  concepto.naturaleza === 'salario_ordinario' && concepto.formaDeCalculo === 'por_dia';

const jornalDe = (tramo: TramoDeCalculo): ConceptoAsignado | undefined => tramo.asignados.find(esElJornal);

/** La tarifa con que se paga el día de un permiso con goce: el salario por día de la condición; `null` si no lo hay. */
export function tarifaDelPermiso(tramo: TramoDeCalculo, convencion: Convencion) {
  const jornal = jornalDe(tramo);
  return jornal === undefined ? null : { ...valorPactado(jornal.concepto, tramo, convencion), jornal };
}

const tienePermiso = (dias: DiasDelTramo): boolean => dias.esJornalero && dias.conGoce.num > 0n;

/**
 * El jornalero (jornal, destajo y mixto) cobra el día de un permiso con goce con su tarifa por día (§3.9, paso 1; D22-8).
 * La línea es de sistema: no entra en el promedio por día laborado del salario mínimo, porque ese día no se laboró.
 */
export function lineasDePermisosConGoce(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): LineaCalculada[] {
  return dias.filter(tienePermiso).flatMap((delTramo) => {
    const tarifa = tarifaDelPermiso(delTramo.tramo, contexto.convencion);
    if (tarifa === null) return [];
    return lineaDe(tarifa.jornal.concepto, {
      monto: aEntero(por(tarifa.centavos, delTramo.conGoce)),
      origen: 'sistema',
      cantidad: aTexto(delTramo.conGoce),
      valor: tarifa.texto,
    });
  });
}

/** Un permiso con goce de jornalero sin tarifa por día (destajo puro): no hay con qué pagarlo y el recibo lo avisa. */
export const hayPermisoSinTarifa = (dias: readonly DiasDelTramo[]): boolean =>
  dias.some((delTramo) => tienePermiso(delTramo) && jornalDe(delTramo.tramo) === undefined);
