import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { enmascararCuenta } from '../../proyector-de-trabajadores.js';
import type { DestinoDelPago } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

export type DestinoVisible = Pick<DestinoDelPago, 'entrega' | 'receptor' | 'cuentaDeEntrega'>;

/**
 * A quién se entregaría hoy lo retenido por una orden, para verlo antes de pagar: no se puede escribir. Solo de órdenes
 * con líneas que quien pregunta ve.
 */
export class VerDestinoDelPago {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /** @throws RecursoNoEncontrado */
  ejecutar(
    operador: Operador,
    { descuentoId, vista }: { descuentoId: string; vista: VistaDeDescuentos },
  ): Promise<DestinoVisible> {
    const { unidadDeTrabajo, lector, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { personas } = await lector.leer({ conEmbargos: vista.verEmbargos });
      const seVe = personas.some(({ lineas }) => lineas.some((linea) => linea.descuentoId === descuentoId));
      if (!seVe) throw new RecursoNoEncontrado('La retención');
      const { entrega, receptor, cuentaDeEntrega } = await pagos.destino(descuentoId);
      const cuenta = cuentaDeEntrega === null ? null : enmascararCuenta(cuentaDeEntrega);
      return { entrega, receptor, cuentaDeEntrega: cuenta };
    });
  }
}
