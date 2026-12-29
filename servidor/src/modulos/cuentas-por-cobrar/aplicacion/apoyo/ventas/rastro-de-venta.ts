import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoDeVentaEnEvento } from '../../../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import { auditarPreciosEscritos } from './rastro-de-precios.js';
import { VentaRegistrada } from '../../../dominio/eventos-de-ventas.js';
import { RECURSO_DE_VENTAS } from './dependencias-de-ventas.js';
import type { VencidoAutorizado } from './revision-de-lotes-vencidos.js';
import type { VentaPreparada } from './venta-preparada.js';

/** La venta ya guardada con lo que hace falta para dejar su rastro. */
export interface VentaGuardada {
  ventaId: string;
  empresaId: string;
  preparada: VentaPreparada;
}

/**
 * Deja en la auditoría lo que se salió de lo normal: registrar con otra fecha (S-24) y un descuento sobre el tope
 * (§14.2). Dentro de la unidad de trabajo de la venta.
 */
export async function auditarLoExcepcional(auditoria: Auditoria, guardada: VentaGuardada) {
  await auditarRetrofecha(auditoria, guardada);
  await auditarCobroDirecto(auditoria, guardada);
  await auditarDescuento(auditoria, guardada);
  await auditarPreciosEscritos(auditoria, guardada);
  await auditarLimiteExcedido(auditoria, guardada);
}

async function auditarLimiteExcedido(auditoria: Auditoria, { ventaId, preparada }: VentaGuardada) {
  if (!preparada.limiteExcedido) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    motivo: 'Venta sobre el límite de crédito del cliente',
    anterior: preparada.limiteExcedido,
  });
}

/** Lo vencido que salió queda con quién lo autorizó, para qué y cuáles lotes. */
export async function auditarVencidos(auditoria: Auditoria, ventaId: string, vencidos: VencidoAutorizado | null) {
  if (!vencidos) return;
  const { motivo, ...anterior } = vencidos;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    motivo,
    anterior: { loteVencido: anterior },
  });
}

async function auditarRetrofecha(auditoria: Auditoria, { ventaId, preparada }: VentaGuardada) {
  const { retrofecha, fecha } = preparada;
  if (!retrofecha) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    motivo: retrofecha.motivo,
    anterior: { fechaRegistrada: fecha.fecha, deAnioAnterior: retrofecha.deAnioAnterior },
  });
}

async function auditarDescuento(auditoria: Auditoria, { ventaId, preparada }: VentaGuardada) {
  const { descuentoAutorizado, calculo } = preparada;
  const descuentoSobreElTope = calculo.descuentoSobreElTopeEnCentavos;
  if (!descuentoAutorizado || descuentoSobreElTope === 0) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    anterior: {
      descuentoSobreElTope,
      autorizadoPor: descuentoAutorizado.usuarioId,
      autoaprobado: descuentoAutorizado.autoaprobado,
    },
  });
}

/** Una venta de la caja directa queda siempre en la auditoría: monto, medios, cliente y quién autorizó (§24.8-E). */
async function auditarCobroDirecto(auditoria: Auditoria, { ventaId, preparada }: VentaGuardada) {
  const { cobroDirecto, cliente } = preparada;
  if (!cobroDirecto) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    motivo: 'Venta cobrada sin caja ni banco',
    anterior: {
      cobroDirecto: {
        montoEnCentavos: cobroDirecto.montoEnCentavos,
        medios: cobroDirecto.medios,
        cliente,
        autorizadoPor: cobroDirecto.autorizadoPor,
        autoaprobado: cobroDirecto.autoaprobado,
      },
    },
  });
}

const lineasDelEvento = ({ calculo }: VentaPreparada) =>
  calculo.lineas.map((linea) => ({
    productoId: linea.productoId,
    tipo: linea.tipo,
    claseFiscal: linea.claseFiscal,
    conceptoDeIngresoId: linea.conceptoDeIngresoId,
    totalCentavos: aCentavos(linea.total),
    esComponenteDeCombo: linea.ordenDelCombo !== null,
  }));

/** Lo que la venta ya guardada añade a lo preparado. */
interface LoGuardado {
  clase: 'formal' | 'control';
  fiscal: { regimenIva: string | null; regimenIsr: string | null };
  cargoId: string | null;
  pagos: PagoDeVentaEnEvento[];
  pendienteDeCertificar?: true;
}

/** El evento que Contabilidad y los demás escuchan: dinero en centavos. */
export function eventoDeVentaRegistrada(
  { ventaId, empresaId, preparada }: VentaGuardada,
  { clase, fiscal, cargoId, pagos, pendienteDeCertificar }: LoGuardado,
): VentaRegistrada {
  const { calculo, forma, cliente, motivo, condicion, entrega, inscrita } = preparada;
  return new VentaRegistrada({
    ...{ empresaId, fecha: preparada.fecha.fecha, ventaId, clase, formaId: forma.id.valor },
    ...{ condicion, entrega, clienteId: cliente.id, cargoId },
    totalCentavos: calculo.totalEnCentavos,
    descuentoCentavos: calculo.descuentoEnCentavos,
    inscrita,
    motivoDeControl: motivo.motivo,
    ...fiscal,
    lineas: lineasDelEvento(preparada),
    pagos,
    ...(pendienteDeCertificar ? { pendienteDeCertificar } : {}),
  });
}
