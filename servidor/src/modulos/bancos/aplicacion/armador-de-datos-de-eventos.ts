import type {
  ConceptoEnElEvento,
  DatosDeMovimientoEnElEvento,
} from '../../core/contratos/bancos-movimientos.contratos.js';
import { aCentavos } from '../dominio/centavos.js';
import { MODULO_CUENTAS_POR_PAGAR } from '../dominio/conceptos-reservados.js';
import type { ConceptosDeMovimientos } from './conceptos-de-movimientos.js';
import type { MovimientoDto } from './dto/movimiento.dto.js';

/** La nota está marcada para que Cuentas por pagar la aplique a facturas. */
export const marcadaParaCuentasPorPagar = (movimiento: Pick<MovimientoDto, 'marcadaParaModulo'>): boolean =>
  movimiento.marcadaParaModulo === MODULO_CUENTAS_POR_PAGAR;

/** Un monto opcional en centavos; nulo si no lo hay. */
function centavosOpcionales(monto: string | null | undefined): number | null {
  return monto === null || monto === undefined ? null : aCentavos(monto);
}

/**
 * Arma lo que dicen los eventos de un movimiento a partir de su DTO: el reparto por concepto con la clave de sistema y
 * la actividad de flujo de cada concepto (que el DTO no trae).
 */
export class ArmadorDeDatosDeEventos {
  constructor(private readonly conceptos: ConceptosDeMovimientos) {}

  /** El reparto del movimiento: su desglose si lo tiene; si no, todo el monto a su concepto. */
  async conceptosDe(movimiento: MovimientoDto): Promise<ConceptoEnElEvento[]> {
    const partes =
      movimiento.desglose.length > 0
        ? movimiento.desglose
        : [{ conceptoId: movimiento.conceptoId, monto: movimiento.monto }];
    const lineas: ConceptoEnElEvento[] = [];
    for (const { conceptoId, monto } of partes) lineas.push(await this.concepto(conceptoId, aCentavos(monto)));
    return lineas;
  }

  /** Un concepto con su monto, tal como lo dicen los eventos. */
  async concepto(conceptoId: string, montoCentavos: number): Promise<ConceptoEnElEvento> {
    const { nombre, claveDeSistema, actividadDeFlujo, admiteFactura } = (
      await this.conceptos.existente(conceptoId)
    ).instantanea();
    return { conceptoId, nombre, claveDeSistema, actividadDeFlujo, admiteFactura, montoCentavos };
  }

  async movimiento(empresaId: string, movimiento: MovimientoDto): Promise<DatosDeMovimientoEnElEvento> {
    return {
      empresaId,
      movimientoId: movimiento.id,
      cuentaBancariaId: movimiento.cuentaBancariaId,
      tipo: movimiento.tipo,
      fecha: movimiento.fecha,
      montoCentavos: aCentavos(movimiento.monto),
      conceptos: await this.conceptosDe(movimiento),
      marcadoParaCuentasPorPagar: marcadaParaCuentasPorPagar(movimiento),
      interesBrutoCentavos: centavosOpcionales(movimiento.interesBruto),
      isrRetenidoCentavos: centavosOpcionales(movimiento.isrRetenido),
      beneficiario: movimiento.beneficiario,
      numero: movimiento.numeroDeCheque ?? movimiento.numero,
      chequeId: movimiento.chequeId,
      transferenciaId: movimiento.transferenciaId,
      // Solo si lo hay: un evento sin tercero queda igual que antes de CT-TER-B.
      ...(movimiento.terceroId ? { terceroId: movimiento.terceroId } : {}),
    };
  }
}
