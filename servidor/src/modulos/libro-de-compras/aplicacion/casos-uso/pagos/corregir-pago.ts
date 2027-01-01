import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos, PagoAnotado } from './anotador-de-pagos.js';
import { exigirMotivo, pagoVigenteBloqueado } from './pago-vigente.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagos;
  anotador: AnotadorDePagos;
  quitador: QuitadorDePagos;
}

export interface PeticionDeCorregir {
  pagoId: string;
  datos: DatosDelPago;
  motivo: string;
}

/** Corregir es quitar el pago y anotar otro que lo recuerda. */
export class CorregirPago {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, peticion: PeticionDeCorregir): Promise<PagoAnotado> {
    const { unidadDeTrabajo, pagos, anotador, quitador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const motivo = exigirMotivo(peticion.motivo);
      const pago = await pagoVigenteBloqueado(pagos, peticion.pagoId);
      await quitador.quitar(operador, { pago, motivo, accion: 'corregir' });
      const { documentoId, sentido, id: corrigeAId } = pago;
      const notaId = pago.notaId ?? undefined;
      return anotador.anotar(operador, { documentoId, sentido, corrigeAId, notaId, datos: peticion.datos });
    });
  }
}
