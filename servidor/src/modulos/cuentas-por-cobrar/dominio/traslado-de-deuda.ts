import { etiquetaDe, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import { CargosNoTrasladables, TrasladoQueNoCuadra } from './errores.js';

/** Por qué se anula el ajuste que pasa a la factura; los reportes de ajustes anulados excluyen estos. */
export const MOTIVO_DEL_TRASLADO_DE_AJUSTE = 'Trasladado a la factura que regulariza el comprobante';

/** La factura que reemplaza a los comprobantes de control. */
export interface FacturaQueSustituye {
  clienteId: string;
  clase: DocumentoPorCobrar['clase'];
  totalCentavos: number;
}

/**
 * La deuda de unos comprobantes de control pasa a una factura solo si son cargos de control vigentes del mismo
 * cliente y suman **exactamente** su total: el saldo del cliente no cambia ni un centavo (§6.4).
 * @throws CargosNoTrasladables, TrasladoQueNoCuadra
 */
export function exigirCargosTrasladables(
  factura: FacturaQueSustituye,
  { pedidos, cargos }: { pedidos: readonly string[]; cargos: readonly DocumentoPorCobrar[] },
): void {
  if (factura.clase !== 'cargo' || cargos.length !== new Set(pedidos).size || cargos.length !== pedidos.length) {
    throw new CargosNoTrasladables('Uno de los comprobantes a regularizar no está en la cartera o se repite.');
  }
  const ajeno = cargos.find(
    (cargo) =>
      cargo.origen !== 'venta_de_control' || cargo.estado !== 'vigente' || cargo.clienteId !== factura.clienteId,
  );
  if (ajeno) {
    throw new CargosNoTrasladables(`El documento ${etiquetaDe(ajeno)} no es un comprobante vigente de este cliente.`);
  }
  const suma = cargos.reduce((total, { totalCentavos }) => total + totalCentavos, 0);
  if (suma !== factura.totalCentavos) throw new TrasladoQueNoCuadra();
}

/** Regularizar no le da más plazo al cliente: la factura hereda el vencimiento más antiguo (§6.4). */
export function vencimientoMasAntiguo(cargos: readonly Pick<DocumentoPorCobrar, 'vencimiento'>[]): string {
  return cargos.map(({ vencimiento }) => vencimiento!).sort()[0]!;
}
