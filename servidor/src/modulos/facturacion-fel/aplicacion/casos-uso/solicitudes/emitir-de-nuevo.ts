import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PedidoDeEmisionDeNuevo } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { SolicitarEmision } from './solicitar-emision.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: Pick<RepositorioDeSolicitudes, 'rechazadaPorLaSat'>;
  emitir: Pick<SolicitarEmision, 'ejecutar'>;
}

/** Pide otra vez lo que la SAT rechazó, con los mismos datos y la fecha nueva. */
export class EmitirDeNuevo {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si la SAT no rechazó esa solicitud de ese documento; las de pedir una emisión. */
  ejecutar(operador: Operador, pedido: PedidoDeEmisionDeNuevo): Promise<{ solicitudId: string }> {
    const { unidadDeTrabajo, solicitudes, emitir } = this.dependencias;
    const { recurso, documentoId, solicitudId, emitidoEn } = pedido;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const dueno = { recursoDueno: recurso, documentoDuenoId: documentoId, operacion: 'emitir' as const };
      const anterior = await solicitudes.rechazadaPorLaSat(dueno, solicitudId);
      if (!anterior) throw new RecursoNoEncontrado('La nota que la SAT rechazó');
      return emitir.ejecutar(operador, {
        ...{ recurso, documentoId, conexionId: anterior.conexionId, reemplazaAId: solicitudId },
        documento: { ...anterior.documento, emitidoEn },
        topeDeConsumidorFinalCentavos: pedido.topeDeConsumidorFinalCentavos,
        notaAConsumidorFinal: pedido.notaAConsumidorFinal,
      });
    });
  }
}
