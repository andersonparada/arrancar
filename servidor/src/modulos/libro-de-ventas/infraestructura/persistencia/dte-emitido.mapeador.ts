import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { DteEmitido } from '../../dominio/bandeja/dte-emitido.js';
import type { dteEmitidos } from './dte-emitidos.tablas.js';

type Fila = typeof dteEmitidos.$inferSelect;
type FilaNueva = typeof dteEmitidos.$inferInsert;

/** Traduce entre la fila de `dte_emitidos` y la entidad. */
export const mapeadorDeDteEmitido = {
  aEntidad({
    id,
    empresaId,
    cuentaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...campos
  }: Fila): DteEmitido {
    return DteEmitido.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(dte: DteEmitido): FilaNueva {
    const { id, empresaId, ...datos } = dte.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  /** Lo único que cambia después de importar: el estado en la bandeja, y el borrador. */
  aCambios(dte: DteEmitido): Partial<FilaNueva> {
    const { estado, documentoId, motivoDeDescarte, descartadoEn, descartadoPor, motivoDeBloqueo } = dte.instantanea();
    const { clienteId, conceptoDeIngresoId, tipoDeLinea, claseFiscal, destino, documentoAfectadoId } =
      dte.instantanea();
    return {
      ...{ estado, documentoId, motivoDeDescarte, descartadoEn, descartadoPor, motivoDeBloqueo },
      ...{ clienteId, conceptoDeIngresoId, tipoDeLinea, claseFiscal, destino, documentoAfectadoId },
    };
  },

  /** Lo que cambia cuando una nueva carga trae la fila otra vez: los datos de la SAT y el último lote. */
  aDatosDeLaSat(dte: DteEmitido): Partial<FilaNueva> {
    const { autorizacionFel, tipoDte, serie, numero, fechaEmision, nitEmisor, codigoDeEstablecimiento } =
      dte.instantanea();
    const { tipoDeIdentificacion, nitReceptor, nombreReceptor } = dte.instantanea();
    const { total, iva, otrosImpuestos, otrosImpuestosDetalle, moneda, filaOriginal } = dte.instantanea();
    const { estadoSat, anuladoEnLaSatEl, loteId } = dte.instantanea();
    return {
      ...{ autorizacionFel, tipoDte, serie, numero, fechaEmision, nitEmisor, codigoDeEstablecimiento },
      ...{ tipoDeIdentificacion, nitReceptor, nombreReceptor },
      ...{ total, iva, otrosImpuestos, otrosImpuestosDetalle, moneda, filaOriginal },
      ...{ estadoSat, anuladoEnLaSatEl, loteId },
    };
  },
};
