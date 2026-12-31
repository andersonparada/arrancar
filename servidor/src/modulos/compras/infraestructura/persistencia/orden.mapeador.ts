import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Orden, type Desenlace, type PropiedadesDeOrden } from '../../dominio/orden.js';
import type { ordenes } from './ordenes.tablas.js';

export type FilaDeOrden = typeof ordenes.$inferSelect;

const desenlace = (usuarioId: string | null, en: Date | null, motivo: string | null): Desenlace | null =>
  usuarioId && en && motivo ? { usuarioId, en, motivo } : null;

function columnasDeDesenlaces({ cierre, anulacion }: Readonly<PropiedadesDeOrden>) {
  const de = (hecho: Desenlace | null) => hecho ?? { usuarioId: null, en: null, motivo: null };
  const [cerrada, anulada] = [de(cierre), de(anulacion)];
  return {
    cerradaPor: cerrada.usuarioId,
    cerradaEn: cerrada.en,
    motivoDeCierre: cerrada.motivo,
    anuladaPor: anulada.usuarioId,
    anuladaEn: anulada.en,
    motivoDeAnulacion: anulada.motivo,
  };
}

/** La fila sin lo que la entidad no guarda así: los desenlaces y las marcas. */
function sinDesenlaces(fila: FilaDeOrden) {
  const {
    cerradaPor: _cp,
    cerradaEn: _ce,
    motivoDeCierre: _cm,
    anuladaPor: _ap,
    anuladaEn: _ae,
    motivoDeAnulacion: _am,
    creadoEn: _c,
    actualizadoEn: _a,
    creadoPor: _cpor,
    actualizadoPor: _apor,
    ...resto
  } = fila;
  return resto;
}

export const mapeadorDeOrden = {
  aEntidad(fila: FilaDeOrden): Orden {
    const { id, totalConIva, totalEnQuetzales, ...resto } = sinDesenlaces(fila);
    return Orden.desde({
      ...resto,
      id: Identificador.desde(id),
      totalConIva: aCentavos(totalConIva),
      totalEnQuetzales: aCentavos(totalEnQuetzales),
      cierre: desenlace(fila.cerradaPor, fila.cerradaEn, fila.motivoDeCierre),
      anulacion: desenlace(fila.anuladaPor, fila.anuladaEn, fila.motivoDeAnulacion),
    });
  },

  aFila(orden: Orden) {
    const propiedades = orden.instantanea();
    const { id, totalConIva, totalEnQuetzales, cierre: _, anulacion: _a, ...resto } = propiedades;
    return {
      ...resto,
      id: id.valor,
      totalConIva: deCentavos(totalConIva),
      totalEnQuetzales: deCentavos(totalEnQuetzales),
      ...columnasDeDesenlaces(propiedades),
    };
  },
};
