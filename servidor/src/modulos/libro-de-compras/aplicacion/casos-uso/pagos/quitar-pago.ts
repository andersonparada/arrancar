import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import { exigirMotivo, pagoVigenteBloqueado } from './pago-vigente.js';
import type { QuitadorDePagos } from './quitador-de-pagos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  pagos: RepositorioDePagos;
  quitador: QuitadorDePagos;
}

export class QuitarPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** @returns el aviso de lo que queda por hacer a mano. */
  ejecutar(operador: Operador, { pagoId, motivo }: { pagoId: string; motivo: string }): Promise<{ avisos: string[] }> {
    const { unidadDeTrabajo, pagos, quitador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const limpio = exigirMotivo(motivo);
      const pago = await pagoVigenteBloqueado(pagos, pagoId);
      await quitador.quitar(operador, { pago, motivo: limpio, accion: 'quitar' });
      const aviso = 'Recuerde anular en Dinero guardado la salida que anotó por este pago.';
      return { avisos: pago.conDineroGuardado ? [aviso] : [] };
    });
  }
}
