/**
 * Lo pedido y lo recibido sin factura en «Dinero por mes» (§10 del diseño): consume lo previsto de su rubro, suma su
 * pago con IVA según el plazo del proveedor y su IVA cuenta como crédito.
 */
import type { AporteDeDinero, PagoPendiente } from '../../../core/contratos/presupuestos-dinero.contratos.js';
import type { DatosDelDinero } from '../dinero/entrada.js';
import type { HechoQueConsume } from '../dinero/previsto.js';
import { sumarDias } from '../meses.js';
import { avisosDeLoPedido, entregasPorContar, mesDe, mesEsperado, type LoPedido } from './lo-pedido.js';

/** Sin plazo puesto, un mes. */
const DIAS_DE_FABRICA = 30;

const pago = (concepto: string, fecha: string, centavos: number): PagoPendiente => ({
  sentido: 'sale',
  concepto,
  fecha,
  centavos,
});

interface Partes {
  hechos: HechoQueConsume[];
  pagos: PagoPendiente[];
  /** El IVA que vendrá en las facturas, por mes. */
  credito: Array<[mes: string, centavos: number]>;
}

const plazoDe = ({ plazos }: LoPedido, proveedorId: string) => plazos[proveedorId] ?? DIAS_DE_FABRICA;

function cuentaDe({ contabilidad }: DatosDelDinero, conceptoId: string): string | null {
  const cuentas = contabilidad?.cuentaDeConceptoDeGasto;
  return cuentas?.get(conceptoId) ?? cuentas?.get(null) ?? null;
}

function deLasOrdenes(datos: DatosDelDinero, loPedido: LoPedido): Partes {
  const mesActual = mesDe(datos.hoy);
  const partes: Partes = { hechos: [], pagos: [], credito: [] };
  for (const linea of loPedido.pedido.lineas.filter((l) => l.sinIvaCentavos > 0 || l.conIvaCentavos > 0)) {
    const { lineaId, medida, conceptoId, enviadaEn, proveedor, proveedorId } = linea;
    const mes = mesEsperado(linea.fecha, mesActual);
    partes.hechos.push({
      ...{ id: `orden:${lineaId}`, registradoEn: enviadaEn, mes, conceptoId, centavos: linea.sinIvaCentavos },
      medidas: [medida],
      cuentaId: cuentaDe(datos, conceptoId),
      sinMarcas: medida === 'gasto',
      // Lo que se espera más adelante no le quita a lo previsto de antes, que todavía no está atrasado.
      soloDelMes: mes > mesActual,
    });
    const llega = linea.fecha > datos.hoy ? linea.fecha : datos.hoy;
    const fecha = sumarDias(llega, plazoDe(loPedido, proveedorId));
    partes.pagos.push(pago(proveedor, fecha, linea.conIvaCentavos));
    partes.credito.push([mes, linea.conIvaCentavos - linea.sinIvaCentavos]);
  }
  return partes;
}

function deLasEntregas(datos: DatosDelDinero, loPedido: LoPedido): Partes {
  const partes: Partes = { hechos: [], pagos: [], credito: [] };
  for (const entrega of entregasPorContar(loPedido)) {
    const { movimientoId, registradoEn, fecha, proveedor, proveedorId, conceptoDelPedido, parte } = entrega;
    const iva = Math.round(entrega.ivaCentavos * parte);
    partes.hechos.push({
      ...{ id: `entrada:${movimientoId}`, registradoEn, mes: mesDe(fecha), conceptoId: conceptoDelPedido },
      centavos: Math.round(entrega.compraCentavos * parte),
      medidas: ['compra'],
      cuentaId: cuentaDe(datos, conceptoDelPedido),
    });
    const vence = sumarDias(fecha, plazoDe(loPedido, proveedorId));
    partes.pagos.push(pago(proveedor, vence, Math.round(entrega.porPagarCentavos * parte) + iva));
    partes.credito.push([mesEsperado(fecha, mesDe(datos.hoy)), iva]);
  }
  return partes;
}

const aporte = (titulo: string, permisoDeDetalle: string, pagos: PagoPendiente[]): AporteDeDinero[] => {
  const conMonto = pagos.filter(({ centavos }) => centavos > 0);
  return conMonto.length > 0 ? [{ titulo, permisoDeDetalle, pagos: conMonto }] : [];
};

function conCredito(actual: ReadonlyMap<string, number>, nuevo: Partes['credito']): Map<string, number> {
  const suma = new Map(actual);
  for (const [mes, centavos] of nuevo) suma.set(mes, (suma.get(mes) ?? 0) + centavos);
  return suma;
}

/** Los mismos datos con lo pedido y lo entregado sumados; sin nada de eso, no cambian. */
export function conLoPedido(datos: DatosDelDinero, loPedido: LoPedido | null): DatosDelDinero {
  if (!loPedido) return datos;
  const ordenes = deLasOrdenes(datos, loPedido);
  const entregas = deLasEntregas(datos, loPedido);
  return {
    ...datos,
    compras: [...datos.compras, ...ordenes.hechos, ...entregas.hechos],
    aportes: [
      ...datos.aportes,
      ...aporte('Órdenes de compra', 'compras.ordenes.ver-precios', ordenes.pagos),
      ...aporte('Recibido sin factura', 'inventarios.costos.ver', entregas.pagos),
    ],
    creditoPorMes: conCredito(datos.creditoPorMes, [...ordenes.credito, ...entregas.credito]),
    avisosDeLoPedido: avisosDeLoPedido(loPedido),
  };
}
