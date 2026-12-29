/** El escenario de las ventas que se certifican desde la venta: cuentas por rol, eventos y saldos por mes (céntimos). */
import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { ProveedoresEnMemoria } from './dobles-de-hechos.js';
import { armarEscenarioDeHechos, eventoRegistrado } from './escenario-de-hechos.soporte.js';

const CUENTAS = {
  caja_de_ventas: 'Caja',
  banco_sin_modulo: 'Banco',
  tarjeta_por_liquidar: 'Tarjeta por liquidar',
  clientes: 'Clientes',
  clientes_por_facturar: 'Clientes por facturar',
  anticipos_de_clientes: 'Anticipos',
  ventas_por_certificar: 'Ventas por certificar',
  ingresos_por_ventas: 'Ventas',
  iva_debito_fiscal: 'IVA débito',
  iva_pendiente_de_documentar: 'IVA pendiente',
} as const satisfies Partial<Record<RolDeCuenta, string>>;

export type CuentaDeCertificacion = keyof typeof CUENTAS;

export const ENTREGA = '2026-05-04';

export const enEfectivo = (montoCentavos: number) => ({ montoCentavos, destinoDelDinero: 'caja', cobroId: null });

/** La venta entregada y sin factura: 10 × Q112.00 = Q1,120.00 de contado en efectivo, salvo lo que se cambie. */
export const pendiente = (cambios: object = {}) =>
  eventoRegistrado('cuentas-por-cobrar.venta_registrada', {
    ...{ ventaId: 'venta', clienteId: 'cliente', clase: 'formal', pendienteDeCertificar: true, fecha: ENTREGA },
    ...{ entrega: 'entregada', inscrita: true, regimenIva: 'general', totalCentavos: 112_000 },
    ...{ lineas: [], pagos: [enEfectivo(112_000)] },
    ...cambios,
  });

export const certificada = (fecha = ENTREGA, fechaDeLaEntrega = ENTREGA) =>
  eventoRegistrado('cuentas-por-cobrar.venta_certificada', { ventaId: 'venta', fecha, fechaDeLaEntrega });

/** El ajuste de mayo de esa venta; `cerradaEl` si al confirmarlo ya se había certificado o anulado. */
export const ajustada = (cerradaEl: string | null = null) =>
  eventoRegistrado('cuentas-por-cobrar.venta_sin_factura_ajustada', {
    ...{ ventaId: 'venta', fecha: '2026-05-31', totalCentavos: 112_000, ivaCentavos: 12_000, cerradaEl },
    ingresos: [{ conceptoDeIngresoId: 'concepto', montoCentavos: 100_000 }],
  });

export const facturaDelLibro = (fechaEmision = ENTREGA, cambios: object = {}) =>
  eventoRegistrado('libro-de-ventas.documento_registrado', {
    ...{ documentoId: 'documento', tipo: 'factura', clienteId: 'cliente', fechaEmision, moneda: 'GTQ' },
    ...{ totalCentavos: 112_000, destino: 'cuentas-por-cobrar', liquidacion: [] },
    lineas: [{ conceptoDeIngresoId: 'concepto', baseCentavos: 100_000, ivaCentavos: 12_000 }],
    ...cambios,
  });

/** El recibo que nace al certificar: `fechaContable` es la de la factura. */
export const recibo = (montoCentavos = 112_000, cambios: object = {}) =>
  eventoRegistrado('cuentas-por-cobrar.cobro_registrado', {
    ...{ cobroId: 'recibo', clienteId: 'cliente', forma: 'caja', fecha: ENTREGA, fechaContable: ENTREGA },
    ...{ montoCentavos, destinoDelDinero: 'caja', cuentaBancariaId: null, saldoAFavorCentavos: 0 },
    ...{ aplicaciones: [{ cargoId: 'cargo', montoCentavos, fecha: ENTREGA }], retenciones: [] },
    ...cambios,
  });

export async function armarEscenarioDeCertificacion() {
  const e = await armarEscenarioDeHechos();
  e.dependencias.proveedores = new ProveedoresEnMemoria({}, { cliente: 'tercero-cliente' });
  await e.crearDetalle({ codigo: '1.9', nombre: 'Ventas y cobros', esDeDetalle: false });
  const cuentas = {} as Record<CuentaDeCertificacion, string>;
  for (const [indice, [rol, nombre]] of Object.entries(CUENTAS).entries()) {
    const { id } = await e.crearDetalle({ codigo: `1.9.${String(indice + 1).padStart(2, '0')}`, nombre });
    cuentas[rol as CuentaDeCertificacion] = id;
    e.enlaces.enlazar(rol as CuentaDeCertificacion, id);
  }
  /** Debe menos Haber de cada cuenta que quedó distinta de cero; con `mes` (`2026-05`), solo lo de ese mes. */
  const saldos = (mes = '') => {
    const netos: Partial<Record<CuentaDeCertificacion, number>> = {};
    for (const [rol, id] of Object.entries(cuentas) as Array<[CuentaDeCertificacion, string]>) {
      const neto = e
        .partidasAutomaticas()
        .filter((p) => p.instantanea().estado === 'contabilizada' && p.fecha.startsWith(mes))
        .flatMap((p) => p.lineas)
        .filter(({ cuentaId }) => cuentaId === id)
        .reduce((suma, { debe, haber }) => suma + debe - haber, 0);
      if (neto !== 0) netos[rol] = neto;
    }
    return netos;
  };
  return { ...e, cuentas, saldos };
}
