import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Reparto, type RepartoId } from '../../dominio/reparto.js';
import { centesimasATexto, textoACentesimas } from '../../dominio/superficie.js';
import type { lineasDeReparto, repartos } from './repartos.tablas.js';

type FilaDeReparto = typeof repartos.$inferSelect;
type FilaDeLinea = typeof lineasDeReparto.$inferSelect;

function lineaDe(linea: FilaDeLinea) {
  return {
    id: Identificador.desde<'LineaDeReparto'>(linea.id),
    cicloId: linea.cicloId,
    baseCalculada: linea.baseCalculada,
    montoCentavos: aCentavos(linea.monto),
  };
}

/** Entre las filas de `cultivos.repartos` y `lineas_de_reparto` y la entidad. Marcas de tiempo y autoría no llegan al dominio. */
export const mapeadorDeReparto = {
  aEntidad(fila: FilaDeReparto, lineas: FilaDeLinea[]): Reparto {
    return Reparto.reconstruir({
      id: Identificador.desde<'Reparto'>(fila.id) as RepartoId,
      empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
      localidadId: fila.localidadId,
      mes: fila.mes,
      fecha: fila.fecha,
      base: fila.base,
      deCierre: fila.deCierre,
      rubroId: fila.rubroId,
      montoCentavos: aCentavos(fila.monto),
      superficieUtilCentesimas: fila.superficieUtilM2 === null ? null : textoACentesimas(fila.superficieUtilM2),
      montoNoAbsorbidoCentavos: aCentavos(fila.montoNoAbsorbido),
      lineas: lineas.map(lineaDe),
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulado' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(reparto: Reparto): typeof repartos.$inferInsert {
    const p = reparto.instantanea();
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      localidadId: p.localidadId,
      mes: p.mes,
      fecha: p.fecha,
      base: p.base,
      deCierre: p.deCierre,
      rubroId: p.rubroId,
      monto: deCentavos(p.montoCentavos),
      superficieUtilM2: p.superficieUtilCentesimas === null ? null : centesimasATexto(p.superficieUtilCentesimas),
      montoNoAbsorbido: deCentavos(p.montoNoAbsorbidoCentavos),
    };
  },

  aFilasDeLineas(reparto: Reparto): Array<typeof lineasDeReparto.$inferInsert> {
    const p = reparto.instantanea();
    return p.lineas.map((linea) => ({
      id: linea.id.valor,
      empresaId: p.empresaId.valor,
      repartoId: p.id.valor,
      localidadId: p.localidadId,
      cicloId: linea.cicloId,
      baseCalculada: linea.baseCalculada,
      monto: deCentavos(linea.montoCentavos),
    }));
  },
};
