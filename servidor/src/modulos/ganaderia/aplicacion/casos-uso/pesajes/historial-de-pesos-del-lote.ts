import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { gananciaReciente, gananciasDeLaSerie, proyeccionALaMeta } from '../../../dominio/ganancia-diaria.js';
import type { HistorialDePesosDeLoteDto, PesajeDeLoteDto } from '../../dto/pesaje.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDePesajesDeLote } from './dependencias-de-pesajes.js';

interface MetasDelLote {
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
}

/** Cada pesaje con su ganancia, la ganancia reciente y, si hay meta de peso, cuándo se alcanzaría a ese ritmo. */
function armarHistorial(pesajes: PesajeDeLoteDto[], metas: MetasDelLote): HistorialDePesosDeLoteDto {
  const puntos = pesajes.map(({ fecha, pesoPromedioKg }) => ({ fecha, pesoKg: pesoPromedioKg }));
  const ganancias = gananciasDeLaSerie(puntos);
  const gananciaRecienteKg = gananciaReciente(puntos);
  const actual = puntos.at(-1);
  const pesoMetaKg = metas.pesoMetaKg === null ? null : Number(metas.pesoMetaKg);
  return {
    pesajes: pesajes.map((pesaje, i) => ({ ...pesaje, gananciaDiariaKg: ganancias[i] ?? null })),
    gananciaRecienteKg,
    ...metas,
    proyeccion: actual ? proyeccionALaMeta({ actual, gananciaKgPorDia: gananciaRecienteKg, pesoMetaKg }) : null,
  };
}

export class HistorialDePesosDelLote {
  constructor(private readonly dependencias: DependenciasDePesajesDeLote) {}

  /**
   * Los pesajes del lote, del más antiguo al más reciente, con el peso promedio de cada uno, su ganancia diaria y el
   * avance contra las metas del plan de levante.
   * @throws RecursoNoEncontrado si el lote no existe o no se ve.
   */
  ejecutar(operador: Operador, loteId: string): Promise<HistorialDePesosDeLoteDto> {
    const { unidadDeTrabajo, consultas, lotes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { pesoMetaKg, gdpMetaKg } = (await loteExistente(lotes, loteId)).instantanea();
      return armarHistorial(await consultas.delLote(loteId), { pesoMetaKg, gdpMetaKg });
    });
  }
}
