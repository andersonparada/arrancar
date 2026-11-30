import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { DteRecibido } from '../../dominio/dte-recibido.js';
import type { dteRecibidos } from './dte-recibidos.tablas.js';

type Fila = typeof dteRecibidos.$inferSelect;
type FilaNueva = typeof dteRecibidos.$inferInsert;

/** Traduce entre la fila de `dte_recibidos` y la entidad. */
export const mapeadorDeDteRecibido = {
  aEntidad({
    id,
    empresaId,
    cuentaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    // La moneda llega a la entidad con MM-L2; hasta entonces la bandeja solo admite quetzales.
    moneda: _moneda,
    ...campos
  }: Fila): DteRecibido {
    return DteRecibido.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(dte: DteRecibido): FilaNueva {
    const { id, empresaId, ...datos } = dte.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Lo único que cambia después de importar: el estado en la bandeja, y el borrador. */
  aCambios(dte: DteRecibido): Partial<FilaNueva> {
    const { estado, documentoId, motivoDeDescarte, descartadoEn, descartadoPor, motivoDeBloqueo } = dte.instantanea();
    const { proveedorId, conceptoId, destino, fechaRecepcion, periodo, noVinculado, documentoAfectadoId } =
      dte.instantanea();
    return {
      ...{ estado, documentoId, motivoDeDescarte, descartadoEn, descartadoPor, motivoDeBloqueo },
      ...{ proveedorId, conceptoId, destino, fechaRecepcion, periodo, noVinculado, documentoAfectadoId },
    };
  },

  /** Lo que cambia cuando una nueva carga trae la fila otra vez: los datos de la SAT y el último lote. */
  aDatosDeLaSat(dte: DteRecibido): Partial<FilaNueva> {
    const { autorizacionFel, tipoDte, serie, numero, fechaEmision, nitEmisor, nombreEmisor, nitReceptor } =
      dte.instantanea();
    const { total, iva, idp, otrosImpuestos, otrosImpuestosDetalle, filaOriginal } = dte.instantanea();
    const { estadoSat, anuladoEnLaSatEl, loteId } = dte.instantanea();
    return {
      ...{ autorizacionFel, tipoDte, serie, numero, fechaEmision, nitEmisor, nombreEmisor, nitReceptor },
      ...{ total, iva, idp, otrosImpuestos, otrosImpuestosDetalle, filaOriginal },
      ...{ estadoSat, anuladoEnLaSatEl, loteId },
    };
  },
};
