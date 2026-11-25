import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Solo una cuota pendiente se marca u omite. */
export class CuotaNoPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuota_no_pendiente';

  constructor() {
    super('La cuota ya está documentada u omitida: solo una cuota pendiente se marca u omite.');
  }
}

/** Solo una cuota documentada se desmarca. */
export class CuotaNoDocumentada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuota_no_documentada';

  constructor() {
    super('Solo una cuota documentada se puede desmarcar.');
  }
}

/** Un contrato con cuotas documentadas ya tiene historia: no se anula ni se elimina. */
export class ContratoConCuotasDocumentadas extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_con_cuotas_documentadas';

  constructor(accion: 'anular' | 'eliminar') {
    super(
      accion === 'anular'
        ? 'El contrato tiene cuotas documentadas: desmárquelas primero o termine el contrato en vez de anularlo.'
        : 'El contrato tiene cuotas documentadas: no se elimina. Termínelo o anúlelo.',
    );
  }
}

/** Un contrato con cuotas vencidas sin documentar ya corrió: no se elimina, se anula. */
export class ContratoConCuotasVencidas extends ReglaDeNegocioInfringida {
  readonly codigo = 'contrato_con_cuotas_vencidas';

  constructor() {
    super('El contrato tiene cuotas vencidas sin documentar: no se elimina. Anúlelo si fue un error.');
  }
}
