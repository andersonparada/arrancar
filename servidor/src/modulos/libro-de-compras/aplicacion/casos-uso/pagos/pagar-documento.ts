import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';

export interface PeticionDePagar {
  documentoId: string;
  datos: DatosDelPago;
  /** `pago` es «Ya se pagó»; `devolucion`, «Ya me lo devolvió». */
  sentido: SentidoDelPago;
}

export class PagarDocumento {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; anotador: AnotadorDePagos }) {}

  ejecutar(operador: Operador, peticion: PeticionDePagar): Promise<PagoAnotado> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.anotador.anotar(operador, peticion),
    );
  }
}
