import type { Asignacion } from '../../../dominio/asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DatosDeRentaEnEspecie } from '../../../dominio/eventos.js';

/** Lo que dicen los eventos de una renta en especie; el ciclo es nulo cuando va a la bolsa común. */
export function datosDeEventoDeRenta(entrada: {
  empresaId: string;
  ciclo: Ciclo | null;
  asignacion: Asignacion;
}): DatosDeRentaEnEspecie {
  const { empresaId, ciclo, asignacion } = entrada;
  const { id, localidadId, cicloId, fecha, montoCentavos, renta } = asignacion.instantanea();
  if (!renta) throw new Error('La asignación no es una renta en especie.');
  const { contratoId, articuloId, mes, cantidad, arrendadorTerceroId } = renta;
  const { cultivoId = null, clase = null } = ciclo?.instantanea() ?? {};
  return {
    ...{ empresaId, localidadId, cicloId, cultivoId, claseDeCiclo: clase, fecha },
    ...{ asignacionId: id.valor, contratoId, articuloId, mes, cantidad, arrendadorTerceroId },
    aBolsa: asignacion.aBolsa,
    montoCentavos,
  };
}
