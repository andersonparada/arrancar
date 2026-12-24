import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { textoDeMedios } from '../../dominio/datos-de-labor.js';
import { Labor, type PropiedadesDeLabor, type TrabajadorDeLabor } from '../../dominio/labor.js';
import type { labores } from './labores.tablas.js';
import type { trabajadoresDeLabor } from './trabajadores-de-labor.tablas.js';

type FilaDeLabor = typeof labores.$inferSelect;
type FilaDeTrabajador = typeof trabajadoresDeLabor.$inferSelect;

/** Los medios jornales de un texto de la base (`"2.50"` son 5). */
const mediosDeTexto = (texto: string): number => aCentavos(texto) / 50;
const nuloOCentavos = (texto: string | null): number | null => (texto === null ? null : aCentavos(texto));
const nuloOTexto = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

function trabajadorAEntidad(fila: FilaDeTrabajador): TrabajadorDeLabor {
  return {
    jornaleroId: fila.jornaleroId,
    nombre: fila.nombre,
    dpi: fila.dpi,
    medios: mediosDeTexto(fila.jornales),
    afiliado: fila.afiliadoIgss,
    factorAplicado: aCentavos(fila.factorAplicado),
    costoCentavos: aCentavos(fila.monto),
    prestacionesCentavos: aCentavos(fila.prestaciones),
    cuotasPatronalesCentavos: aCentavos(fila.cuotasPatronales),
  };
}

/** Lo que se guarda de una labor sin el lugar ni el detalle: jornales, tarifa, factores y lo calculado. */
function jornalesAEntidad(fila: FilaDeLabor) {
  return {
    medios: mediosDeTexto(fila.jornales),
    mediosConIgss: mediosDeTexto(fila.jornalesConIgss),
    tarifaCentavos: nuloOCentavos(fila.tarifa),
    bonificacionCentavos: aCentavos(fila.bonificacionDiaria),
    factorDePrestaciones: aCentavos(fila.factorDePrestaciones),
    factorDeCuotasPatronales: aCentavos(fila.factorDeCuotasPatronales),
    costo: {
      costoCentavos: aCentavos(fila.costoDeJornales),
      prestacionesCentavos: aCentavos(fila.prestaciones),
      cuotasPatronalesCentavos: aCentavos(fila.cuotasPatronales),
    },
  };
}

function jornalesAFila(p: Readonly<PropiedadesDeLabor>) {
  return {
    jornales: textoDeMedios(p.medios),
    jornalesConIgss: textoDeMedios(p.mediosConIgss),
    tarifa: nuloOTexto(p.tarifaCentavos),
    costoDeJornales: deCentavos(p.costo.costoCentavos),
    bonificacionDiaria: deCentavos(p.bonificacionCentavos),
    factorDePrestaciones: deCentavos(p.factorDePrestaciones),
    factorDeCuotasPatronales: deCentavos(p.factorDeCuotasPatronales),
    prestaciones: deCentavos(p.costo.prestacionesCentavos),
    cuotasPatronales: deCentavos(p.costo.cuotasPatronalesCentavos),
    cargaLaboral: deCentavos(p.costo.prestacionesCentavos + p.costo.cuotasPatronalesCentavos),
  };
}

/** Traduce entre las filas de la labor y de su detalle, y la entidad. */
export const mapeadorDeLabor = {
  aEntidad(fila: FilaDeLabor, trabajadores: readonly FilaDeTrabajador[]): Labor {
    const { id, empresaId, anio, numero, cicloId, localidadId, parcelaId, fecha, tipoDeLaborId, rubroId } = fila;
    return Labor.reconstruir({
      ...jornalesAEntidad(fila),
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      ...{ anio, numero, cicloId, localidadId, parcelaId, fecha, tipoDeLaborId, rubroId },
      trabajadores: trabajadores.map(trabajadorAEntidad),
      maquina: fila.activoFijoId
        ? { activoFijoId: fila.activoFijoId, horasCentesimas: aCentavos(fila.horasDeMaquina ?? '0') }
        : null,
      areaTrabajadaCentesimas: nuloOCentavos(fila.areaTrabajadaM2),
      observaciones: fila.observaciones,
      delDiaDeCuadrilla: fila.origenDeJornales === 'planilla',
      estado: fila.estado,
      anulacion:
        fila.estado === 'anulada' && fila.fechaDeAnulacion && fila.motivoDeAnulacion
          ? { fecha: fila.fechaDeAnulacion, motivo: fila.motivoDeAnulacion }
          : null,
    });
  },

  aFila(labor: Labor): typeof labores.$inferInsert {
    const p = labor.instantanea();
    const { anio, numero, cicloId, localidadId, parcelaId, fecha, tipoDeLaborId, rubroId, observaciones, estado } = p;
    return {
      ...jornalesAFila(p),
      id: p.id.valor,
      empresaId: p.empresaId.valor,
      ...{ anio, numero, cicloId, localidadId, parcelaId, fecha, tipoDeLaborId, rubroId, observaciones, estado },
      activoFijoId: p.maquina?.activoFijoId ?? null,
      horasDeMaquina: nuloOTexto(p.maquina?.horasCentesimas ?? null),
      areaTrabajadaM2: nuloOTexto(p.areaTrabajadaCentesimas),
    };
  },

  trabajadoresAFilas(labor: Labor): Array<typeof trabajadoresDeLabor.$inferInsert> {
    const { id, empresaId, localidadId, trabajadores } = labor.instantanea();
    return trabajadores.map((t) => ({
      empresaId: empresaId.valor,
      laborId: id.valor,
      localidadId,
      jornaleroId: t.jornaleroId,
      nombre: t.nombre,
      dpi: t.dpi,
      jornales: textoDeMedios(t.medios),
      afiliadoIgss: t.afiliado,
      factorAplicado: deCentavos(t.factorAplicado),
      monto: deCentavos(t.costoCentavos),
      prestaciones: deCentavos(t.prestacionesCentavos),
      cuotasPatronales: deCentavos(t.cuotasPatronalesCentavos),
    }));
  },
};
