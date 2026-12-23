import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ClaveDeReporte, GrupoDeRetencion, ResultadosDeReportes } from '../../servicios/reportes.api';
import {
  NOMBRES_DE_IMPUESTO,
  TEXTO_DE_ESTADO_DE_RETENCION,
  VENTANA_DE_REPORTES as textos,
} from '../../textos-de-reportes';

/** Cómo se escribe cada columna: el dinero y los números van a la derecha. */
export type TipoDeColumna = 'texto' | 'dinero' | 'entero' | 'fecha' | 'mes' | 'porcentaje';

export interface ColumnaDeReporte {
  clave: string;
  titulo: string;
  tipo: TipoDeColumna;
}

export type Celda = string | number | null;

/** Un reporte ya aplanado para una tabla genérica: columnas, filas, fila de total y cifras de arriba. */
export interface TablaDeReporte {
  columnas: ColumnaDeReporte[];
  filas: Array<Record<string, Celda>>;
  total: Record<string, Celda> | null;
  resumen: Array<{ etiqueta: string; valor: string; destacado?: boolean }>;
}

const texto = (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo: 'texto' });
const dinero = (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo: 'dinero' });
const entero = (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo: 'entero' });
const mes = (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo: 'mes' });
const fecha = (clave: string, titulo: string): ColumnaDeReporte => ({ clave, titulo, tipo: 'fecha' });

/** Las filas del servidor son objetos con claves conocidas; la tabla genérica las lee por clave. */
const filasDe = (filas: readonly object[]): Array<Record<string, Celda>> => filas as Array<Record<string, Celda>>;

const grupoDe = (origen: string, impuesto: 'iva' | 'isr'): GrupoDeRetencion =>
  origen === 'factura_especial' ? 'facturaEspecial' : impuesto;

const numeroDelDocumento = (serie: string | null, numero: string): string => (serie ? `${serie}-${numero}` : numero);

type Armador<C extends ClaveDeReporte> = (datos: ResultadosDeReportes[C]) => TablaDeReporte;

const debitoFiscal: Armador<'debito-fiscal'> = ({ meses, total }) => ({
  columnas: [
    mes('periodo', 'Mes'),
    dinero('bienes', 'Bienes'),
    dinero('servicios', 'Servicios'),
    dinero('exentoYNoAfecto', 'Exento y no afecto'),
    dinero('exportacion', 'Exportaciones'),
    dinero('debitoDeFacturas', 'IVA de facturas'),
    dinero('debitoDeNotasDeDebito', 'IVA de notas de débito'),
    dinero('debitoDeNotasDeCredito', 'IVA de notas de crédito'),
    dinero('debitoFiscal', 'Débito fiscal'),
  ],
  filas: filasDe(meses),
  total: { periodo: textos.total, ...total },
  resumen: [{ etiqueta: 'Débito fiscal del rango', valor: formatearMonto(total.debitoFiscal), destacado: true }],
});

const COLUMNAS_DE_RETENCIONES: ColumnaDeReporte[] = [
  mes('periodoDeAplicacion', 'Mes'),
  texto('cliente', 'Cliente'),
  texto('nitDelCliente', 'NIT'),
  texto('impuesto', 'Impuesto'),
  texto('nombreDeLaRegla', 'Regla'),
  texto('documento', 'Documento'),
  fecha('fechaDelDocumento', 'Fecha del documento'),
  texto('estado', 'Estado'),
  texto('constancia', 'Constancia'),
  fecha('fechaDeLaConstancia', 'Fecha de la constancia'),
  dinero('base', 'Base'),
  dinero('monto', 'Retenido'),
];

const retencionesRecibidas: Armador<'retenciones-recibidas'> = ({ filas, total }) => ({
  columnas: COLUMNAS_DE_RETENCIONES,
  filas: filasDe(
    filas.map((fila) => ({
      ...fila,
      impuesto: NOMBRES_DE_IMPUESTO[grupoDe(fila.origen, fila.impuesto)],
      estado: TEXTO_DE_ESTADO_DE_RETENCION[fila.estado],
    })),
  ),
  total: { periodoDeAplicacion: textos.total, base: total.base, monto: total.monto },
  resumen: (['iva', 'isr', 'facturaEspecial'] as const).flatMap((grupo) => [
    {
      etiqueta: `${NOMBRES_DE_IMPUESTO[grupo]} con constancia`,
      valor: formatearMonto(total.grupos[grupo].conConstancia),
    },
    {
      etiqueta: `${NOMBRES_DE_IMPUESTO[grupo]} sin constancia`,
      valor: formatearMonto(total.grupos[grupo].sinConstancia),
    },
  ]),
});

const sinConstancia: Armador<'retenciones-sin-constancia'> = ({ clientes, tramos, total, cantidad }) => ({
  columnas: [
    texto('cliente', 'Cliente'),
    texto('nitDelCliente', 'NIT'),
    entero('cantidad', 'Retenciones'),
    fecha('masAntiguaDesde', 'La más antigua desde'),
    entero('diasDeLaMasAntigua', 'Días'),
    ...tramos.map((nombre, indice) => dinero(`tramo${indice}`, nombre)),
    dinero('total', 'Total'),
  ],
  filas: filasDe(
    clientes.map((cliente) => ({
      ...cliente,
      ...Object.fromEntries(cliente.porTramo.map((monto, indice) => [`tramo${indice}`, monto])),
    })),
  ),
  total: { cliente: textos.total, cantidad, total },
  resumen: [
    { etiqueta: 'Retenciones sin constancia', valor: String(cantidad) },
    { etiqueta: 'Monto sin acreditar', valor: formatearMonto(total), destacado: true },
  ],
});

const ventasPorCliente: Armador<'ventas-por-cliente'> = ({ filas, total }) => ({
  columnas: [
    texto('cliente', 'Cliente'),
    texto('nit', 'NIT'),
    entero('documentos', 'Documentos'),
    dinero('ventas', 'Ventas'),
    dinero('notasDeCredito', 'Notas de crédito'),
    dinero('ventasNetas', 'Ventas netas'),
    dinero('ivaNeto', 'IVA'),
    dinero('totalNeto', 'Total'),
  ],
  filas: filasDe(filas),
  total: { cliente: textos.total, ...total },
  resumen: [{ etiqueta: 'Ventas netas del rango', valor: formatearMonto(total.ventasNetas), destacado: true }],
});

const ventasPorConcepto: Armador<'ventas-por-concepto'> = ({ filas, total }) => ({
  columnas: [
    texto('concepto', 'Concepto'),
    texto('tipo', 'Tipo'),
    entero('lineas', 'Líneas'),
    dinero('base', 'Base'),
    dinero('iva', 'IVA'),
    dinero('total', 'Total'),
  ],
  filas: filasDe(filas.map((fila) => ({ ...fila, tipo: fila.tipo === 'bien' ? 'Bien' : 'Servicio' }))),
  total: { concepto: textos.total, lineas: total.lineas, base: total.base, iva: total.iva, total: total.total },
  resumen: [{ etiqueta: 'Base del rango', valor: formatearMonto(total.base), destacado: true }],
});

const activosFijos: Armador<'ventas-de-activos-fijos'> = ({ filas, total }) => ({
  columnas: [
    fecha('fecha', 'Fecha'),
    texto('nit', 'NIT'),
    texto('cliente', 'Cliente'),
    texto('tipoDte', 'Tipo'),
    texto('documento', 'Documento'),
    texto('descripcion', 'Descripción'),
    dinero('base', 'Base'),
    dinero('iva', 'IVA'),
    dinero('total', 'Total'),
    texto('destino', 'Llegó a su destino'),
  ],
  filas: filasDe(
    filas.map((fila) => ({
      ...fila,
      documento: numeroDelDocumento(fila.serie, fila.numero),
      destino: fila.procesadoEnDestino ? 'Sí' : 'No',
    })),
  ),
  total: { fecha: textos.total, ...total },
  resumen: [{ etiqueta: 'Total vendido', valor: formatearMonto(total.total), destacado: true }],
});

const anioDelPequeno: Armador<'ventas-del-anio-del-pequeno-contribuyente'> = ({ limite, ventasDelAnio, meses }) => ({
  columnas: [
    mes('periodo', 'Mes'),
    dinero('ventas', 'Ventas'),
    dinero('acumulado', 'Acumulado'),
    { clave: 'porcentajeDelLimite', titulo: '% del límite', tipo: 'porcentaje' },
    texto('aviso', 'Aviso'),
  ],
  filas: filasDe(meses),
  total: null,
  resumen: [
    { etiqueta: 'Vendido en el año', valor: formatearMonto(ventasDelAnio), destacado: true },
    { etiqueta: 'Límite anual', valor: limite === null ? textos.sinLimite : formatearMonto(limite) },
  ],
});

const ARMADORES: { [C in ClaveDeReporte]: Armador<C> } = {
  'debito-fiscal': debitoFiscal,
  'retenciones-recibidas': retencionesRecibidas,
  'retenciones-sin-constancia': sinConstancia,
  'ventas-por-cliente': ventasPorCliente,
  'ventas-por-concepto': ventasPorConcepto,
  'ventas-de-activos-fijos': activosFijos,
  'ventas-del-anio-del-pequeno-contribuyente': anioDelPequeno,
};

/** Aplana la respuesta de un reporte en una tabla genérica. */
export function tablaDe<C extends ClaveDeReporte>(clave: C, datos: ResultadosDeReportes[C]): TablaDeReporte {
  return (ARMADORES[clave] as Armador<C>)(datos);
}

/** Si el reporte no trae ninguna fila (el del año siempre trae los doce meses). */
export function estaVacio<C extends ClaveDeReporte>(clave: C, datos: ResultadosDeReportes[C]): boolean {
  if (clave === 'ventas-del-anio-del-pequeno-contribuyente') return false;
  return tablaDe(clave, datos).filas.length === 0;
}
