import type { OperacionConTipoPorRevisar } from '../../../../core/contratos/multimoneda.contratos.js';
import type {
  ConsultasDeMonedaExtranjera,
  MovimientoConTipoDeReferencia,
  RangoDeLaPregunta,
} from '../../puertos/consultas-de-moneda-extranjera.js';

const NOMBRE_DEL_TIPO = { credito: 'Nota de crédito', debito: 'Nota de débito', cheque: 'Cheque' } as const;

function operacionDe(movimiento: MovimientoConTipoDeReferencia): OperacionConTipoPorRevisar {
  const referencia = movimiento.referencia ? ` ${movimiento.referencia}` : '';
  return {
    modulo: 'bancos',
    recurso: 'bancos.movimientos',
    registroId: movimiento.movimientoId,
    descripcion: `${NOMBRE_DEL_TIPO[movimiento.tipo]}${referencia}`,
    ruta: `/bancos/cuentas-bancarias/${movimiento.cuentaBancariaId}`,
    moneda: movimiento.moneda,
    fecha: movimiento.fecha,
    fechaDelTipoDeCambio: movimiento.fechaDelTipoDeCambio,
    tipoDeCambio: movimiento.tipoDeCambio,
    montoEnMonedaCentavos: movimiento.montoCentavos,
    montoEnQuetzalesCentavos: movimiento.montoEnQuetzalesCentavos,
  };
}

/**
 * Responde `multimoneda.operaciones_con_tipo_por_revisar` con los movimientos en moneda extranjera del rango que
 * usaron un tipo de referencia (§8.6). Bancos no decide cuáles hay que revisar: Multimoneda compara cada tipo con el
 * vigente hoy. Los de tipo acordado (sin fecha de publicación) y los revertidos no se informan.
 */
export class ResponderOperacionesConTipoPorRevisarDeBancos {
  constructor(private readonly consultas: ConsultasDeMonedaExtranjera) {}

  async ejecutar(rango: RangoDeLaPregunta): Promise<{ operaciones: OperacionConTipoPorRevisar[] }> {
    const movimientos = await this.consultas.movimientosConTipoDeReferencia(rango);
    return { operaciones: movimientos.map(operacionDe) };
  }
}
