import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { fechaLegible } from './fechas-del-libro.js';

/** Cuántos registros quedarían mal y hasta cinco de ellos, del más antiguo al más reciente. */
export interface MuestraDeRegistros<T> {
  cantidad: number;
  muestra: T[];
}

export interface DocumentoEnLaMuestra {
  id: string;
  serie: string | null;
  numero: string;
}

export interface RetencionEnLaMuestra {
  id: string;
  referencia: string | null;
  fecha: string;
}

/** Hay documentos del libro emitidos antes de la fecha nueva. */
export class DocumentosAntesDeLaFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'documentos_antes_de_la_fecha_de_inicio';

  constructor(fecha: string, { cantidad, primera }: { cantidad: number; primera: string }) {
    const nueva = fechaLegible(fecha);
    const antiguo = fechaLegible(primera);
    const cuantos =
      cantidad === 1
        ? `1 documento emitido antes del ${nueva}, del ${antiguo}`
        : `${cantidad} documentos emitidos antes del ${nueva}; el primero, del ${antiguo}`;
    super(`El Libro de ventas tiene ${cuantos}. Elija esa fecha o una anterior.`, {
      campo: 'fechaDeInicio',
      cantidad,
      primera,
    });
  }
}

/** Una nota vigente corrige una factura del sistema anterior que, con la fecha nueva, tendría que estar en el libro. */
export class NotasConFacturaDesdeLaFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'notas_con_factura_desde_la_fecha_de_inicio';

  constructor(fecha: string, { cantidad, muestra }: MuestraDeRegistros<DocumentoEnLaMuestra>) {
    const nueva = fechaLegible(fecha);
    super(
      cantidad === 1
        ? `Hay 1 nota sobre una factura del sistema anterior con fecha del ${nueva} o posterior. Elija una fecha de inicio posterior a esa factura. O anule la nota aquí por error de captura, mueva la fecha, registre la factura y vuelva a anotar la nota. No la anule en la SAT.`
        : `Hay ${cantidad} notas sobre facturas del sistema anterior con fecha del ${nueva} o posterior. Elija una fecha de inicio posterior a esas facturas. O anule las notas aquí por error de captura, mueva la fecha, registre las facturas y vuelva a anotar las notas. No las anule en la SAT.`,
      { campo: 'fechaDeInicio', cantidad, muestra },
    );
  }
}

/** Una retención de saldo inicial que, con la fecha nueva, sería de un documento que tendría que estar en el libro. */
export class RetencionesDeSaldoInicialDesdeLaFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'retenciones_de_saldo_inicial_desde_la_fecha_de_inicio';

  constructor(fecha: string, { cantidad, muestra }: MuestraDeRegistros<RetencionEnLaMuestra>) {
    const nueva = fechaLegible(fecha);
    super(
      cantidad === 1
        ? `Hay 1 retención de un saldo inicial con fecha del ${nueva} o posterior. Elija una fecha de inicio posterior, o anúlela antes de mover la fecha. Si tiene constancia, anule primero la constancia; si ya se descontó en un cobro, anule primero el cobro.`
        : `Hay ${cantidad} retenciones de saldos iniciales con fecha del ${nueva} o posterior. Elija una fecha de inicio posterior, o anúlelas antes de mover la fecha. Si tienen constancia, anule primero la constancia; si ya se descontaron en un cobro, anule primero el cobro.`,
      { campo: 'fechaDeInicio', cantidad, muestra },
    );
  }
}
