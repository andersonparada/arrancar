import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DocumentoPorVentaAnuladaLeido, LineaLeida, PedidoLeido, VentaAnuladaLeida } from './filas-leidas.js';
import {
  dinero,
  diasEntre,
  entero,
  fecha,
  siNo,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

const COLUMNAS_DE_LINEA = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('caja', 'Caja'),
  texto('producto', 'Producto'),
  texto('vendedor', 'Vendedor'),
];

const datosDeLinea = (l: LineaLeida) => ({
  fecha: l.fecha,
  numero: l.numero,
  caja: l.caja,
  producto: l.producto,
  vendedor: l.vendedor,
});

const descuentos = (lineas: readonly LineaLeida[]): SeccionDeReporte => ({
  clave: 'descuentos',
  titulo: 'Descuentos',
  columnas: [...COLUMNAS_DE_LINEA, texto('dadoPor', 'Dado por'), dinero('descuento', 'Descuento')],
  filas: lineas.map((l) => ({
    ...datosDeLinea(l),
    dadoPor: l.descuentoDadoPor,
    descuento: deCentavos(l.descuentoCentavos),
  })),
});

const bajoElCosto = (lineas: readonly LineaLeida[]): SeccionDeReporte => ({
  clave: 'bajo-el-costo',
  titulo: 'Vendido bajo el costo',
  columnas: [...COLUMNAS_DE_LINEA, dinero('total', 'Cobrado'), dinero('costo', 'Costo')],
  filas: lineas.map((l) => ({
    ...datosDeLinea(l),
    total: deCentavos(l.totalCentavos),
    costo: deCentavos(l.costoCentavos ?? 0),
  })),
});

const COLUMNAS_DE_ANULADA = [
  fecha('fechaDeAnulacion', 'Anulada'),
  fecha('fecha', 'Fecha de la venta'),
  texto('numero', 'Número'),
  texto('caja', 'Caja'),
  texto('cliente', 'Cliente'),
  texto('motivo', 'Motivo'),
  texto('anuladaPor', 'Anuló'),
  texto('autorizadaPor', 'Autorizó'),
  siNo('autoaprobada', 'Autoaprobada'),
  texto('destino', 'Mercadería'),
  dinero('total', 'Total'),
];

const anuladas = (ventas: readonly VentaAnuladaLeida[]): SeccionDeReporte => ({
  clave: 'anuladas',
  titulo: 'Ventas anuladas',
  columnas: COLUMNAS_DE_ANULADA,
  filas: ventas.map((v) => ({
    fechaDeAnulacion: v.fechaDeAnulacion,
    fecha: v.fecha,
    numero: v.numero,
    caja: v.caja,
    cliente: v.cliente,
    motivo: v.motivo,
    anuladaPor: v.anuladaPor,
    autorizadaPor: v.autorizadaPor,
    autoaprobada: v.autoaprobada,
    destino: v.destinoDeLaMercaderia,
    total: deCentavos(v.totalCentavos),
  })),
});

export interface DescuentosYAnulaciones {
  lineas: readonly LineaLeida[];
  ventasAnuladas: readonly VentaAnuladaLeida[];
  verCostos: boolean;
}

/** «Descuentos y anulaciones»: el control antifraude del mostrador (§15.1). Lo bajo el costo pide ver costos. */
export function armarDescuentosYAnulaciones(datos: DescuentosYAnulaciones): CuerpoDeReporte {
  const { lineas, ventasAnuladas, verCostos } = datos;
  const conDescuento = lineas.filter((l) => l.descuentoCentavos > 0);
  const bajas = lineas.filter((l) => l.costoCentavos !== null && l.totalCentavos < l.costoCentavos);
  return {
    totales: [
      totalDinero(
        'descuentos',
        'Descuentos',
        suma(conDescuento, (l) => l.descuentoCentavos),
      ),
      totalEntero('anuladas', 'Ventas anuladas', ventasAnuladas.length),
      totalDinero(
        'anulado',
        'Total anulado',
        suma(ventasAnuladas, (v) => v.totalCentavos),
      ),
      totalEntero('autoaprobadas', 'Anulaciones autoaprobadas', ventasAnuladas.filter((v) => v.autoaprobada).length),
    ],
    secciones: [descuentos(conDescuento), anuladas(ventasAnuladas), ...(verCostos ? [bajoElCosto(bajas)] : [])],
  };
}

const COLUMNAS_DE_PEDIDO = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('cliente', 'Cliente'),
  texto('caja', 'Caja'),
  texto('vendedor', 'Vendedor'),
  entero('dias', 'Antigüedad (días)'),
  dinero('total', 'Total'),
  dinero('pagado', 'Pagado'),
];

const seccionDePedidos = (pedidos: readonly PedidoLeido[], hoy: string): SeccionDeReporte => ({
  clave: 'pedidos',
  titulo: 'Pedidos sin entregar',
  columnas: COLUMNAS_DE_PEDIDO,
  filas: pedidos.map(({ totalCentavos, pagadoCentavos, ...p }) => ({
    ...p,
    dias: diasEntre(p.fecha, hoy),
    total: deCentavos(totalCentavos),
    pagado: deCentavos(pagadoCentavos),
  })),
});

/** «Pedidos sin entregar», con lo pagado por adelantado y su antigüedad (§15.1, S-13). */
export function armarPedidosSinEntregar(pedidos: readonly PedidoLeido[], hoy: string): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('pedidos', 'Pedidos', pedidos.length),
      totalDinero(
        'total',
        'Total',
        suma(pedidos, (p) => p.totalCentavos),
      ),
      totalDinero(
        'pagado',
        'Pagado por adelantado',
        suma(pedidos, (p) => p.pagadoCentavos),
      ),
    ],
    secciones: [seccionDePedidos(pedidos, hoy)],
  };
}

/** Los ajustes y salidas especiales «por venta anulada» que luego se anularon (VCJ-4j). */
export function armarDocumentosPorVentaAnulada(documentos: readonly DocumentoPorVentaAnuladaLeido[]): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('documentos', 'Documentos anulados', documentos.length),
      totalEntero('sinReemplazo', 'Sin otro registrado', documentos.filter((d) => !d.seRegistroOtro).length),
    ],
    secciones: [
      {
        clave: 'documentos',
        titulo: 'Documentos por venta anulada que se anularon',
        columnas: [
          texto('numeroDeVenta', 'Venta'),
          fecha('fechaDeAnulacionDeLaVenta', 'Venta anulada'),
          texto('clase', 'Documento'),
          texto('documento', 'Número'),
          fecha('fechaDeAnulacion', 'Anulado'),
          texto('anuladoPor', 'Anuló'),
          texto('motivo', 'Motivo'),
          siNo('seRegistroOtro', 'Se registró otro'),
        ],
        filas: documentos.map((d) => ({ ...d })),
      },
    ],
  };
}
