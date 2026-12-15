import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { deCentavos } from '../../../dominio/centavos.js';
import type { PuertaDeAprobacion } from '../../puerta-de-aprobacion.js';

type Orden = OrdenesEntreModulos['bancos.evaluar_aprobacion'];

export interface DependenciasDeEvaluarAprobacion {
  unidadDeTrabajo: UnidadDeTrabajo;
  aprobaciones: PuertaDeAprobacion;
}

/**
 * La orden `bancos.evaluar_aprobacion`: dice si un cheque o una nota de débito de otro módulo pasaría por la aprobación y
 * de cuántas personas, con el mismo evaluador de la pantalla. El concepto de una orden siempre pide aprobación. No crea ni
 * cambia nada.
 */
export class EvaluarAprobacion {
  constructor(private readonly dependencias: DependenciasDeEvaluarAprobacion) {}

  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, aprobaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const decision = await aprobaciones.evaluar(operador, {
        tipo: datos.tipo,
        pideElConcepto: true,
        fecha: datos.fecha,
        monto: deCentavos(datos.montoCentavos),
        ...(datos.cuentaBancariaId ? { cuentaBancariaId: datos.cuentaBancariaId } : {}),
        ...(datos.montoEnQuetzalesCentavos === undefined
          ? {}
          : { montoEnQuetzales: deCentavos(datos.montoEnQuetzalesCentavos) }),
        beneficiario: datos.beneficiario,
        cuentaDestinoId: null,
        ...(datos.excluirMovimientoId ? { excluirMovimientoId: datos.excluirMovimientoId } : {}),
      });
      return { aplica: decision.aprobadores > 0, aprobadores: decision.aprobadores };
    });
  }
}
