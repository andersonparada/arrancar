import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LineaDeConcepto } from '../../../../core/contratos/bancos.contratos.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import type { DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

/**
 * El reparto por concepto del cheque o la nota del retiro: lo repartido en recibos es «Pago de planilla» (Operación), lo
 * apartado en anticipos «Anticipos de salario», el faltante «Faltante de efectivo de planilla» y el resto (lo que sigue en el retiro y lo devuelto)
 * «Efectivo para planilla», sin flujo. Sin líneas en cero.
 */
export function conceptosDelDesglose(
  retiro: Pick<RetiroDePlanilla, 'montoCentavos' | 'faltanteCentavos'>,
  repartidoCentavos: number,
  anticiposCentavos = 0,
): LineaDeConcepto[] {
  const conceptos: LineaDeConcepto[] = [
    { claveDeSistema: 'pago_de_planilla', montoCentavos: repartidoCentavos - anticiposCentavos },
    { claveDeSistema: 'anticipo_de_salario', montoCentavos: anticiposCentavos },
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
      conceptos: conceptosDelDesglose(retiro, repartido, await consultas.anticiposDelRetiro(retiro.id)),
    });
  }
}
