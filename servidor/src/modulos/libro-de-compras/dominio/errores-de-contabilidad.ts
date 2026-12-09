import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/**
 * Eliminar un documento cuyo mes ya cerró en Contabilidad lo haría desaparecer de un mes que no se puede reescribir.
 * Se anula, que deja el documento y la reversa de su partida a la vista.
 */
export class DocumentoContabilizadoEnPeriodoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_contabilizado_en_periodo_cerrado';

  constructor(fechaDeEfecto: string) {
    const [anio, mes] = fechaDeEfecto.split('-');
    super(
      `El mes ${mes}/${anio} del documento ya está cerrado en Contabilidad: no se puede eliminar. Anúlelo, que deja su rastro y su reversa.`,
      { fechaDeEfecto },
    );
  }
}
