import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { DivisionDeCiclo, type DivisionId } from '../../dominio/division-de-ciclo.js';
import { centesimasATexto, textoACentesimas } from '../../dominio/superficie.js';
import type { divisionesDeCiclo, renglonesDeDivision } from './divisiones-de-ciclo.tablas.js';

type FilaDeDivision = typeof divisionesDeCiclo.$inferSelect;
type FilaDeRenglon = typeof renglonesDeDivision.$inferSelect;

/** Entre las filas de `cultivos.divisiones_de_ciclo` y `renglones_de_division` y la entidad. */
export const mapeadorDeDivision = {
  aEntidad(fila: FilaDeDivision, renglones: FilaDeRenglon[]): DivisionDeCiclo {
    return DivisionDeCiclo.reconstruir({
      id: Identificador.desde<'DivisionDeCiclo'>(fila.id) as DivisionId,
      empresaId: Identificador.desde<'Empresa'>(fila.empresaId),
      localidadId: fila.localidadId,
      cicloDeOrigenId: fila.cicloDeOrigenId,
      cicloNuevoId: fila.cicloNuevoId,
      fecha: fila.fecha,
      politicaDeCostoTardio: fila.politicaDeCostoTardio,
      areaTrasladadaCentesimas: textoACentesimas(fila.areaTrasladadaM2),
      areaDelOrigenCentesimas: textoACentesimas(fila.areaDelOrigenM2),
      renglones: renglones.map((renglon) => ({
        id: Identificador.desde<'RenglonDeDivision'>(renglon.id),
        rubroId: renglon.rubroId,
        montoCentavos: aCentavos(renglon.monto),
      })),
      montoCentavos: aCentavos(fila.monto),
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(division: DivisionDeCiclo): typeof divisionesDeCiclo.$inferInsert {
    const p = division.instantanea();
    return {
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      localidadId: p.localidadId,
      cicloDeOrigenId: p.cicloDeOrigenId,
      cicloNuevoId: p.cicloNuevoId,
      fecha: p.fecha,
      politicaDeCostoTardio: p.politicaDeCostoTardio,
      areaTrasladadaM2: centesimasATexto(p.areaTrasladadaCentesimas),
      areaDelOrigenM2: centesimasATexto(p.areaDelOrigenCentesimas),
      monto: deCentavos(p.montoCentavos),
    };
  },

  aFilasDeRenglones(division: DivisionDeCiclo): Array<typeof renglonesDeDivision.$inferInsert> {
    const p = division.instantanea();
    return p.renglones.map((renglon) => ({
      id: renglon.id.valor,
      empresaId: p.empresaId.valor,
      divisionId: p.id.valor,
      localidadId: p.localidadId,
      rubroId: renglon.rubroId,
      monto: deCentavos(renglon.montoCentavos),
    }));
  },
};
