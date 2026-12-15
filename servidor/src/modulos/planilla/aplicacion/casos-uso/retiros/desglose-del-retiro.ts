import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaDeConcepto } from '../../../../core/contratos/bancos.contratos.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

/**
 * El reparto por concepto del cheque o la nota del retiro: lo repartido a los trabajadores es «Pago de planilla»
 * (Operación), el faltante «Faltante de efectivo de planilla» y el resto (lo que sigue en el retiro y lo devuelto)
 * «Efectivo para planilla», sin flujo. Sin líneas en cero.
 */
export function conceptosDelDesglose(
  retiro: Pick<RetiroDePlanilla, 'montoCentavos' | 'faltanteCentavos'>,
  repartidoCentavos: number,
): LineaDeConcepto[] {
  const conceptos: LineaDeConcepto[] = [
    { claveDeSistema: 'pago_de_planilla', montoCentavos: repartidoCentavos },
    { claveDeSistema: 'faltante_de_efectivo_de_planilla', montoCentavos: retiro.faltanteCentavos },
    {
      claveDeSistema: 'efectivo_para_planilla',
      montoCentavos: retiro.montoCentavos - repartidoCentavos - retiro.faltanteCentavos,
    },
  ];
  return conceptos.filter(({ montoCentavos }) => montoCentavos > 0);
}

/**
 * Vuelve a fijar en Bancos el reparto por concepto del movimiento del retiro (idempotente). Se llama al repartir, anular
 * un pago de efectivo y liquidar; quien llama ya bloqueó el retiro.
 */
export class DesgloseDelRetiro {
  constructor(private readonly dependencias: Pick<DependenciasDePagos, 'consultas' | 'bancos'>) {}

  async fijar(operador: Operador, retiro: RetiroDePlanilla): Promise<void> {
    const { consultas, bancos } = this.dependencias;
    const repartido = await consultas.repartidoDelRetiro(retiro.id);
    await bancos.fijarDesglose(operador, {
      documentoId: retiro.id,
      movimientoId: retiro.movimientoId,
      conceptos: conceptosDelDesglose(retiro, repartido),
    });
  }
}
