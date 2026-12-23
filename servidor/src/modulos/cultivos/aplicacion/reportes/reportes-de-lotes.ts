import { avisoDePorDescargar } from './aviso-de-por-descargar.js';
import type { FilaDeReporte } from '../dto/reporte.dto.js';
import { leyendaDeBodegas, sinRazonesParciales } from './cifras-por-bodega.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

/** Lo que el balance dice cuando no calcula lo trasladado ni la diferencia. */
const LEYENDA_DEL_BALANCE_PARCIAL =
  'No se calcula: usted no ve todas las bodegas por donde pasó la cosecha. Lo trasladado a una bodega que usted no ve no aparece en «Existencia».';

/** Cosechado contra vendido, consumido, otras salidas y existencia, por ciclo y lote; la diferencia es producto perdido. */
export const balanceDeProduccion: DefinicionDeReporte = {
  clave: 'balance-de-produccion',
  titulo: 'Balance de producción',
  conMontos: false,
  alcances: ['bodegas'],
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cultivo', 'Cultivo'),
    columna('articulo', 'Artículo'),
    columna('lote', 'Lote'),
    columna('cosechado', 'Cosechado', 'cantidad'),
    columna('vendido', 'Vendido', 'cantidad'),
    columna('consumido', 'Consumido por otro módulo', 'cantidad'),
    columna('aProduccion', 'Salida a producción', 'cantidad'),
    columna('otrasSalidas', 'Otras salidas', 'cantidad'),
    columna('existencia', 'Existencia', 'cantidad'),
    columna('enTransito', 'En tránsito interno', 'cantidad'),
    columna('diferencia', 'Diferencia', 'cantidad'),
  ],
  sumar: [],
  notas: [
    NOTA_DE_ALCANCE,
    'Diferencia = cosechado − vendido − consumido − salida a producción − otras salidas − existencia − en tránsito interno, al final del período (el reporte no usa «desde»). Una diferencia distinta de cero quiere decir que Cultivos e Inventarios no cuadran: revise los movimientos del lote.',
    'El producto que falta en la bodega no se ve aquí hasta que se hace un conteo; entonces sale en «Otras salidas».',
    'Lo enviado a otra bodega y no recibido a la fecha sale en «En tránsito interno»: sigue siendo de la empresa y no es pérdida. Si lleva muchos días, revise los traslados por recibir.',
  ],
  async leer({ consultas }, { filtro, vista }) {
    const filas = await consultas.balanceDeProduccion(filtro);
    return {
      filas: sinRazonesParciales(filas, ['enTransito', 'diferencia'], vista),
      notas: vista.veTodasLasBodegas ? [] : [LEYENDA_DEL_BALANCE_PARCIAL],
    };
  },
};

/** Lleva número, cliente y motivo de ventas: sin `cuentas-por-cobrar.ventas.ver` sale vacía y lo dice. */
const seccionDeVentasDeControl = (filas: FilaDeReporte[], permitido: boolean): SeccionLeida => ({
  clave: 'ventas-de-control',
  titulo: 'Ventas de control sin regularizar',
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('numero', 'Número'),
    columna('cliente', 'Cliente'),
    columna('total', 'Total', 'dinero'),
    columna('motivo', 'Motivo de control'),
    columna('dias', 'Días sin regularizar', 'entero'),
  ],
  filas,
  notas: [
    permitido
      ? 'Ventas de control de producto cosechado que siguen sin su factura desde el día siguiente.'
      : 'No incluye Ventas y cobros: usted no lo puede ver.',
  ],
});

/** Salidas del lote que no son venta, consumo de otro módulo ni salida a producción, y ventas de control sin regularizar. */
export const salidasSinDocumento: DefinicionDeReporte = {
  clave: 'salidas-de-cosecha-sin-documento',
  titulo: 'Salidas de cosecha sin documento',
  conMontos: false,
  alcances: ['bodegas', 'cajas'],
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('ciclo', 'Ciclo'),
    columna('articulo', 'Artículo'),
    columna('lote', 'Lote'),
    columna('clase', 'Clase de documento'),
    columna('motivo', 'Destino o causa'),
    columna('cantidad', 'Cantidad', 'cantidad'),
    columna('costo', 'Costo', 'dinero'),
  ],
  sumar: ['costo'],
  notas: [
    NOTA_DE_ALCANCE,
    'Faltantes, consumo interno, retiros y ajustes de lo cosechado: salidas que no tienen una venta detrás.',
  ],
  async leer({ consultas }, { filtro, vista }) {
    const permitido = vista.ventas === 'permitido';
    const sinRegularizar = permitido ? await consultas.ventasDeControlSinRegularizar(filtro) : [];
    const pendientes = permitido ? await consultas.ventasPorDescargar(filtro) : null;
    return {
      filas: await consultas.salidasSinDocumento(filtro),
      notas: avisoDePorDescargar(pendientes),
      secciones: vista.ventas === 'modulo_apagado' ? [] : [seccionDeVentasDeControl(sinRegularizar, permitido)],
    };
  },
};

/** El peso de cada cosecha recibida tras el cierre sobre lo cosechado del ciclo; marca las que pasan el umbral. */
export const recibidoTrasElCierre: DefinicionDeReporte = {
  clave: 'recibido-tras-el-cierre',
  titulo: 'Cosechas recibidas tras el cierre',
  conMontos: true,
  alcances: ['bodegas'],
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('cosecha', 'Cosecha'),
    columna('fecha', 'Fecha', 'fecha'),
    columna('articulos', 'Productos'),
    columna('papel', 'Papel'),
    columna('valorNeto', 'Valor neto de la cosecha', 'dinero'),
    columna('valorDelCiclo', 'Valor neto cosechado del ciclo', 'dinero'),
    columna('porcentaje', 'Peso sobre lo cosechado (%)', 'cantidad'),
    columna('pasaElUmbral', '¿Pasa el umbral?'),
  ],
  sumar: [],
  notas: [
    NOTA_DE_ALCANCE,
    'Valor neto = cantidad × precio de referencia copiado − costos de venta estimados. Las que pasan el umbral de «subproducto importante» pueden ser en realidad un coproducto: revise su papel.',
  ],
  async leer({ consultas, parametros }, { operador, filtro, vista }) {
    const porcentaje = await parametros.umbralDeSubproducto(operador);
    const filas = await consultas.recibidoTrasElCierre({ ...filtro, porcentaje });
    return {
      filas: sinRazonesParciales(filas, ['porcentaje', 'pasaElUmbral'], vista),
      notas: [`Umbral: ${porcentaje} %.`, ...leyendaDeBodegas(vista)],
    };
  },
};
