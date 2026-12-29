import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { SaldoAFavorAplicado } from '../../../dominio/eventos-de-saldo.js';
import { VentaEntregada } from '../../../dominio/eventos-de-ventas.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';
import type { EntregaEnCartera } from './cartera-al-entregar.js';
import { RECURSO_DE_VENTAS, type DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { DescargaHecha } from './descarga-de-venta.js';
import { pagosDelEvento } from './pagos-de-los-eventos.js';
import type { EntregaRevisada } from './revision-de-entrega.js';

/** La entrega ya guardada con lo que hace falta para dejar su rastro. */
export interface EntregaHecha {
  operador: Operador;
  revisada: EntregaRevisada;
  fecha: string;
  pagos: PagoParaGuardar[];
  descarga: DescargaHecha;
  cartera: EntregaEnCartera;
}

/**
 * Deja en la auditoría lo que se salió de lo normal al entregar (deuda sobre el límite, cambio de motivo o de datos
 * fiscales y cobro directo) y publica que el pedido ya es una venta y cada anticipo aplicado. Dentro de la unidad de
 * trabajo de la entrega.
 */
export async function dejarRastroDeLaEntrega(dependencias: DependenciasDeVentas, entrega: EntregaHecha) {
  await auditarLimite(dependencias, entrega);
  await auditarCambioFiscal(dependencias, entrega);
  await auditarCobroDirecto(dependencias, entrega);
  const entregada = await eventoDeEntrega(dependencias, entrega);
  await dependencias.publicadorDeEventos.publicar([entregada, ...anticiposAplicados(entrega)]);
}

/** El anticipo se aplica después de registrado su cobro: su aviso es por donde un rechazo del cheque lo revierte. */
function anticiposAplicados({ operador, revisada, fecha, cartera }: EntregaHecha): SaldoAFavorAplicado[] {
  const { cargoId, anticipos } = cartera;
  const comun = { empresaId: operador.empresaId, clienteId: revisada.pedido.clienteId!, fecha, cruceId: null };
  return anticipos.map((anticipo) => new SaldoAFavorAplicado({ ...comun, ...anticipo, cargoId: cargoId! }));
}

async function auditarLimite({ auditoria }: DependenciasDeVentas, { revisada }: EntregaHecha) {
  const { limiteExcedido } = revisada.credito;
  if (!limiteExcedido) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: revisada.pedido.id,
    accion: 'ajustar',
    motivo: 'Entrega sobre el límite de crédito del cliente',
    anterior: limiteExcedido,
  });
}

async function auditarCambioFiscal({ auditoria }: DependenciasDeVentas, { revisada }: EntregaHecha) {
  const { pedido, fiscal } = revisada;
  const anterior = {
    motivoDeControl: pedido.motivoDeControl,
    motivoDeControlTexto: pedido.motivoDeControlTexto,
    inscritaAlVender: pedido.inscritaAlVender,
    regimenIva: pedido.regimenIva,
    regimenIsr: pedido.regimenIsr,
  };
  const nuevo = {
    motivoDeControl: fiscal.motivo.motivo,
    motivoDeControlTexto: fiscal.motivo.texto,
    inscritaAlVender: fiscal.inscritaAlVender,
    regimenIva: fiscal.regimenIva,
    regimenIsr: fiscal.regimenIsr,
  };
  if (JSON.stringify(anterior) === JSON.stringify(nuevo)) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: pedido.id,
    accion: 'corregir',
    motivo: 'Datos del día de la entrega del pedido',
    anterior: { ...anterior, nuevo },
  });
}

async function auditarCobroDirecto({ auditoria }: DependenciasDeVentas, { revisada }: EntregaHecha) {
  const { pedido } = revisada;
  if (!revisada.cobroDirecto) return;
  // Los avisos son para quien vende, no parte del rastro.
  const { avisos: _, ...cobroDirecto } = revisada.cobroDirecto;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: pedido.id,
    accion: 'ajustar',
    motivo: 'Venta cobrada sin caja ni banco',
    anterior: { cobroDirecto: { ...cobroDirecto, cliente: { id: pedido.clienteId } } },
  });
}

const lineasDeLaEntrega = ({ revisada, descarga }: EntregaHecha) =>
  revisada.pedido.lineas.map((linea) => {
    const costo = descarga.lineas.get(linea.orden)?.costo ?? null;
    return {
      tipo: linea.tipo,
      claseFiscal: linea.claseFiscal,
      conceptoDeIngresoId: linea.conceptoDeIngresoId,
      totalCentavos: aCentavos(linea.total),
      esComponenteDeCombo: linea.lineaDeComboId !== null,
      costoCentavos: costo === null ? null : aCentavos(costo),
    };
  });

async function eventoDeEntrega({ paraVender }: DependenciasDeVentas, entrega: EntregaHecha): Promise<VentaEntregada> {
  const { operador, revisada, fecha, cartera } = entrega;
  const { pedido, fiscal, caja } = revisada;
  const pagos = await pagosDelEvento(paraVender, {
    pagos: entrega.pagos.map(({ id, medioId, monto }) => ({ id, medioId, montoCentavos: aCentavos(monto) })),
    recibos: cartera.recibos,
    esDirecta: caja.esDirecta,
  });
  return new VentaEntregada({
    ...{ empresaId: operador.empresaId, fecha, fechaDelPedido: pedido.fecha, ventaId: pedido.id },
    ...{ clase: pedido.clase, formaId: pedido.formaId, condicion: pedido.condicion, clienteId: pedido.clienteId },
    ...{ inscrita: fiscal.inscritaAlVender, motivoDeControl: fiscal.motivo.motivo },
    ...{ regimenIva: fiscal.regimenIva, regimenIsr: fiscal.regimenIsr },
    ...{ totalCentavos: aCentavos(pedido.total), descuentoCentavos: aCentavos(pedido.descuento) },
    ...{ cargoId: cartera.cargoId, porCobrarCentavos: revisada.porCobrarEnCentavos },
    ...{ anticiposAplicados: cartera.anticipos, pagos, lineas: lineasDeLaEntrega(entrega) },
    ...(pedido.clase === 'formal' ? { pendienteDeCertificar: true } : {}),
  });
}
