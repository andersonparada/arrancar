import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Perdida } from '../../dominio/perdida.js';
import type { perdidasDeParcelas } from './perdidas-de-parcelas.tablas.js';
import type { perdidas } from './perdidas.tablas.js';

type FilaDePerdida = typeof perdidas.$inferSelect;
type FilaDeParcela = typeof perdidasDeParcelas.$inferSelect;

/** Traduce entre las filas de la pérdida y de sus parcelas, y la entidad. Las superficies son centésimas de m². */
export const mapeadorDePerdida = {
  aEntidad(fila: FilaDePerdida, parcelas: readonly FilaDeParcela[]): Perdida {
    const { anio, numero, cicloId, localidadId, fecha, causa, detalle, soporte, referenciaDelSoporte } = fila;
    return Perdida.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      ...{ anio, numero, cicloId, localidadId, fecha, causa, detalle, soporte, referenciaDelSoporte },
      parcelas: parcelas.map((p) => ({ parcelaId: p.parcelaId, superficieCentesimas: aCentavos(p.superficieM2) })),
      porcentajeCentesimas: fila.porcentaje === null ? null : aCentavos(fila.porcentaje),
      montoCentavos: aCentavos(fila.monto),
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
      acta: fila.archivoId && fila.archivoSha256 ? { archivoId: fila.archivoId, sha256: fila.archivoSha256 } : null,
    });
  },

  aFila(perdida: Perdida): typeof perdidas.$inferInsert {
    const p = perdida.instantanea();
    const { anio, numero, cicloId, localidadId, fecha, causa, detalle, soporte, referenciaDelSoporte } = p;
    const superficie = p.parcelas.reduce((suma, parcela) => suma + parcela.superficieCentesimas, 0);
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      ...{ anio, numero, cicloId, localidadId, fecha, causa, detalle, soporte, referenciaDelSoporte },
      superficieAfectadaM2: deCentavos(superficie),
      porcentaje: p.porcentajeCentesimas === null ? null : deCentavos(p.porcentajeCentesimas),
      monto: deCentavos(p.montoCentavos),
      estado: p.estado,
    };
  },

  parcelasAFilas(perdida: Perdida): Array<typeof perdidasDeParcelas.$inferInsert> {
    const { id, empresaId, localidadId, cicloId, parcelas } = perdida.instantanea();
    return parcelas.map(({ parcelaId, superficieCentesimas }) => ({
      ...{ parcelaId, localidadId, cicloId },
      empresaId: empresaId.valor,
      perdidaId: id.valor,
      superficieM2: deCentavos(superficieCentesimas),
    }));
  },
};
