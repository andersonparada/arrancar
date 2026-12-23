import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Ciclo } from '../dominio/ciclo.js';

/** Un ciclo anual sin parcelas que importen: para casos de uso que solo leen de él cultivo, localidad y clase. */
export function cicloDePrueba(empresaId: string): Ciclo {
  return Ciclo.crear(Identificador.desde(empresaId), {
    codigo: 'MZ-2026',
    nombre: 'Maíz de primera',
    localidadId: crypto.randomUUID(),
    clase: 'anual',
    cultivoId: crypto.randomUUID(),
    variedadId: null,
    destinoId: null,
    plantacionId: null,
    asociadoACicloId: null,
    divididoDeCicloId: null,
    fechaDeSiembraPlaneada: '2026-05-01',
    fechaDeCosechaEsperada: null,
    produccionEsperada: null,
    observaciones: null,
    parcelas: [
      {
        parcelaId: crypto.randomUUID(),
        areaSembradaCentesimas: 698_737,
        cantidadOriginal: null,
        unidadOriginal: null,
        varasPorLadoDeCuerda: null,
        factorDeOcupacion: '1',
      },
    ],
  });
}
