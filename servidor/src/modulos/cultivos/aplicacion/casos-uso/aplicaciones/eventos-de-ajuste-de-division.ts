import { AjusteDeDivisionAVariacion, AjusteDeDivisionDesdeVariacion } from '../../../dominio/eventos.js';
import type { AjusteAVariacion } from '../../puertos/aplicaciones.js';

/** El evento de un ajuste de división sobre la variación, con el ciclo que cede y el que recibe. */
export function eventoDeAjuste(entrada: {
  empresaId: string;
  tipoDeInventario: string;
  ajuste: AjusteAVariacion;
}): AjusteDeDivisionAVariacion | AjusteDeDivisionDesdeVariacion {
  const { empresaId, tipoDeInventario, ajuste } = entrada;
  const datos = {
    ...{ empresaId, tipoDeInventario, localidadId: ajuste.localidadId, fecha: ajuste.fecha },
    ...{ cicloId: ajuste.cicloDeOrigenId, cultivoId: ajuste.cultivoDeOrigenId, claseDeCiclo: ajuste.claseDeOrigen },
    ...{ cicloNuevoId: ajuste.cicloNuevoId, cultivoNuevoId: ajuste.cultivoNuevoId },
    ...{ claseDeCicloNuevo: ajuste.claseNueva, destinoNuevoId: ajuste.destinoNuevoId },
    ...{ ajusteId: ajuste.ajusteId, divisionId: ajuste.divisionId, montoCentavos: ajuste.montoCentavos },
  };
  return ajuste.tratamiento === 'a_variacion'
    ? new AjusteDeDivisionAVariacion(datos)
    : new AjusteDeDivisionDesdeVariacion(datos);
}
