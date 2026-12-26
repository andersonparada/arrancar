import type { DatosDeCuenta } from '../dominio/cuenta.js';
import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { armarEscenarioDeHechos, datosDeFactura, eventoRegistrado } from './escenario-de-hechos.soporte.js';

type Base = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;

const RESULTADOS = { tipo: 'resultados', claseDeFlujo: 'operacion', naturaleza: 'deudora' } as const;

/** Las cuentas que usan las reglas de Inventarios, cada una enlazada a su rol. */
const CUENTAS: Array<[RolDeCuenta, string, Partial<DatosDeCuenta>]> = [
  ['inventario', '1.8.01', {}],
  ['puente_compras_de_inventario', '1.8.02', {}],
  ['retiros_del_propietario', '1.8.03', {}],
  ['apertura_por_regularizar', '1.8.04', {}],
  ['ajustes_de_ejercicios_anteriores', '1.8.05', {}],
  ['iva_no_acreditable', '2.3', { ...RESULTADOS, rubro: 'otros_gastos' }],
  ['otros_ingresos', '2.4', { ...RESULTADOS, rubro: 'otros_gastos' }],
  ['costo_de_ventas', '2.5', { ...RESULTADOS, rubro: 'costo_de_ventas' }],
];

export async function armarEscenarioDeInventarios() {
  const base: Base = await armarEscenarioDeHechos();
  const cuentas = new Map<RolDeCuenta, string>([['gasto_por_concepto', base.cuentasDeHechos.gasto.id]]);
  await base.crearDetalle({ codigo: '1.8', nombre: 'Inventarios', esDeDetalle: false, rubro: null });
  for (const [rol, codigo, cambios] of CUENTAS) {
    const { id } = await base.crearDetalle({ codigo, nombre: `Cuenta de ${rol}`, ...cambios });
    base.enlaces.enlazar(rol, id);
    cuentas.set(rol, id);
  }
  cuentas.set('proveedores', base.cuentasDeHechos.proveedores.id);
  cuentas.set('iva_credito_fiscal', base.cuentasDeHechos.iva.id);
  const lineasVigentes = () =>
    base.partidas
      .todas()
      .filter((partida) => partida.instantanea().estado === 'contabilizada')
      .flatMap((partida) => partida.lineas);
  /** Las cuentas con saldo, sean las que sean: vacío si todo suma cero. */
  const conSaldo = (): Record<string, number> => {
    const netos = new Map<string, number>();
    for (const { cuentaId, debe, haber } of lineasVigentes())
      netos.set(cuentaId, (netos.get(cuentaId) ?? 0) + debe - haber);
    return Object.fromEntries([...netos].filter(([, neto]) => neto !== 0));
  };
  /** Deja un rol sin cuenta; devuelve cómo volver a enlazarlo. */
  const desenlazar = (rol: RolDeCuenta, llave: string | null = null) => {
    base.enlaces.quitar(rol, llave);
    return () => base.enlaces.enlazar(rol, cuentas.get(rol)!, llave);
  };
  /** Debe menos Haber de la cuenta del rol en las partidas contabilizadas. */
  const saldo = (rol: RolDeCuenta): number =>
    lineasVigentes()
      .filter((linea) => linea.cuentaId === cuentas.get(rol))
      .reduce((suma, linea) => suma + linea.debe - linea.haber, 0);
  return { ...base, saldo, conSaldo, desenlazar };
}

export const COMPRA = 'compra-1';
export const NOTA = 'nota-1';

interface LineaDeCompraDePrueba {
  lineaId?: string;
  enPuente: boolean;
  /** IVA no acreditable en centavos (de Q120.00 de IVA). */
  ivaNoAcreditable?: number;
}

const lineaDelLibro = ({ lineaId = 'l1', enPuente, ivaNoAcreditable = 0 }: LineaDeCompraDePrueba, numero: number) => ({
  ...datosDeFactura().lineas[0]!,
  numero,
  lineaId,
  esInventario: true,
  enPuenteDeInventario: enPuente,
  ivaNoAcreditableCentavos: ivaNoAcreditable,
});

/** Una compra de Q1,120.00 por línea (versión 3), o su nota de crédito. */
export function compra(lineas: LineaDeCompraDePrueba[], cambios: Record<string, unknown> = {}) {
  const datos = datosDeFactura({
    documentoId: COMPRA,
    totalCentavos: 112_000 * lineas.length,
    lineas: lineas.map((linea, indice) => lineaDelLibro(linea, indice + 1)),
    ...cambios,
  });
  return eventoRegistrado('libro-de-compras.documento_registrado', datos, 3);
}

export const notaDeCredito = (linea: LineaDeCompraDePrueba, cambios: Record<string, unknown> = {}) =>
  compra([linea], {
    documentoId: NOTA,
    tipo: 'nota_de_credito',
    documentoAfectado: { documentoId: COMPRA, fechaDeEfecto: '2026-03-10' },
    ...cambios,
  });

export function marca(haciaElPuente: boolean, fecha: string, cambios: Record<string, unknown> = {}) {
  return eventoRegistrado('libro-de-compras.marca_de_inventario_cambiada', {
    documentoId: COMPRA,
    lineaId: 'l1',
    conceptoId: 'concepto-1',
    esNotaDeCredito: false,
    haciaElPuente,
    costoCentavos: 100_000,
    ivaNoAcreditableCentavos: 0,
    fecha,
    ...cambios,
  });
}

export const renglon = (cambios: Record<string, unknown> = {}) => ({
  movimientoId: crypto.randomUUID(),
  articuloId: 'articulo-1',
  tipoDeInventario: 'mercaderia',
  cantidad: '10.0000',
  costoCentavos: 100_000,
  lineaEnPuente: false,
  conceptoDeGastoId: 'concepto-1',
  ivaNoAcreditableCentavos: 0,
  ...cambios,
});

/** Un evento de Inventarios (versión 2 salvo las ventas) sobre un documento suyo. */
export function deInventarios(
  nombre: string,
  datos: { documentoId: string; fecha: string } & Record<string, unknown>,
  version = 2,
) {
  const comunes = { empresaId: 'e', clase: nombre, numero: 1, bodegaId: 'b' };
  return eventoRegistrado(`inventarios.${nombre}`, { ...comunes, ...datos }, version);
}

/** La recepción de la compra, o la devolución con la nota. */
export const recepcion = (cambios: Record<string, unknown> = {}, documentoId = 'recepcion-1') =>
  deInventarios('entrada_registrada', {
    documentoId,
    fecha: '2026-03-12',
    causa: 'compra',
    documentoDeCompraId: COMPRA,
    renglones: [renglon(cambios)],
  });

export const devolucion = (cambios: Record<string, unknown> = {}, fecha = '2026-03-20') =>
  deInventarios('devolucion_a_proveedor', {
    documentoId: 'devolucion-1',
    fecha,
    documentoDeCompraId: NOTA,
    renglones: [renglon(cambios)],
  });
