import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';
import type { EfectivoDelPago } from './efectivo-del-pago.js';

export interface PeticionDePagar {
  documentoId: string;
  datos: DatosDelPago;
  /** `pago` es «Ya se pagó»; `devolucion`, «Ya me lo devolvió». */
  sentido: SentidoDelPago;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  anotador: AnotadorDePagos;
  efectivo: EfectivoDelPago;
}

export class PagarDocumento {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, peticion: PeticionDePagar): Promise<PagoAnotado> {
    const { unidadDeTrabajo, anotador, efectivo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (peticion.datos.forma === 'efectivo') await efectivo.tomarTurno(operador);
      return anotador.anotar(operador, peticion);
    });
  }
}
