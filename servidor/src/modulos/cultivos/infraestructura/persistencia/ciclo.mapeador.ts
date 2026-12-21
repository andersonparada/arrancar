import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Ciclo } from '../../dominio/ciclo.js';
import type { ConfiguracionDeCosechasDelCiclo } from '../../dominio/configuracion-de-cosechas-del-ciclo.js';
import type { ParcelaDeCiclo } from '../../dominio/parcelas-de-siembra.js';
import { centesimasATexto, textoACentesimas } from '../../dominio/superficie.js';
import type { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';

type FilaDeCiclo = typeof ciclos.$inferSelect;
type FilaDeParcela = typeof parcelasDeCiclos.$inferSelect;

/** La configuración copiada en el ciclo, en sus tres columnas (nulas mientras el ciclo no tenga cosechas). */
function columnasDeConfiguracion(configuracion: ConfiguracionDeCosechasDelCiclo | null) {
  return {
    coproductoAparte: configuracion?.coproductoAparte ?? null,
    subproductoAparte: configuracion?.subproductoAparte ?? null,
    sinProduccionEsperada: configuracion?.sinProduccionEsperada ?? null,
  };
}

/** Traduce entre las filas de un ciclo y de sus parcelas y la entidad. */
export const mapeadorDeCiclo = {
  aEntidad(fila: FilaDeCiclo, parcelas: readonly FilaDeParcela[]): Ciclo {
    const { fechaDeAnulacion, motivoDeAnulacion, ...datos } = fila;
    const { coproductoAparte, subproductoAparte, sinProduccionEsperada, ...sinConfiguracion } = datos;
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...propios } = sinConfiguracion;
    return Ciclo.reconstruir({
      ...propios,
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      anulacion: fechaDeAnulacion && motivoDeAnulacion ? { fecha: fechaDeAnulacion, motivo: motivoDeAnulacion } : null,
      parcelas: parcelas.map(mapeadorDeCiclo.parcelaAEntidad),
      configuracionDeCosechas:
        coproductoAparte && subproductoAparte && sinProduccionEsperada
          ? { coproductoAparte, subproductoAparte, sinProduccionEsperada }
          : null,
    });
  },

  parcelaAEntidad(fila: FilaDeParcela): ParcelaDeCiclo {
    return {
      parcelaId: fila.parcelaId,
      areaSembradaCentesimas: textoACentesimas(fila.areaSembradaM2),
      cantidadOriginal: fila.cantidadOriginal,
      unidadOriginal: fila.unidadOriginal as ParcelaDeCiclo['unidadOriginal'],
      varasPorLadoDeCuerda: fila.varasPorLadoDeCuerda,
      factorDeOcupacion: fila.factorDeOcupacion,
    };
  },

  aFila(ciclo: Ciclo): typeof ciclos.$inferInsert {
    const { parcelas: _parcelas, anulacion, id, empresaId, configuracionDeCosechas, ...datos } = ciclo.instantanea();
    return {
      ...datos,
      ...columnasDeConfiguracion(configuracionDeCosechas),
      id: id.valor,
      empresaId: empresaId.valor,
      fechaDeAnulacion: anulacion?.fecha ?? null,
      motivoDeAnulacion: anulacion?.motivo ?? null,
    };
  },

  parcelaAFila(ciclo: Ciclo, parcela: ParcelaDeCiclo): typeof parcelasDeCiclos.$inferInsert {
    const { id, empresaId, localidadId } = ciclo.instantanea();
    return {
      cicloId: id.valor,
      empresaId: empresaId.valor,
      localidadId,
      parcelaId: parcela.parcelaId,
      areaSembradaM2: centesimasATexto(parcela.areaSembradaCentesimas),
      cantidadOriginal: parcela.cantidadOriginal,
      unidadOriginal: parcela.unidadOriginal,
      varasPorLadoDeCuerda: parcela.varasPorLadoDeCuerda,
      factorDeOcupacion: parcela.factorDeOcupacion,
    };
  },
};
