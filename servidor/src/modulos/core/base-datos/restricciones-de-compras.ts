import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const MARCAS = ['actualizado_en', 'actualizado_por'];

/**
 * Privilegios de Órdenes de compra: la copia de una versión solo se agrega. Cuándo cambia una orden y sus líneas, además,
 * lo guardan disparadores.
 */
export const RESTRICCIONES_DE_COMPRAS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'compras.ordenes': {
    sin: [],
    actualizarSolo: [
      'numero',
      'anio_de_numero',
      'proveedor_id',
      'cuenta_id',
      'fecha',
      'fecha_esperada',
      'enviada_en',
      'localidad_id',
      'departamento_id',
      'moneda',
      'tipo_de_cambio_pactado',
      'tipo_de_cambio_oficial',
      'total_con_iva',
      'total_en_quetzales',
      'estado',
      'version',
      'revision',
      'condiciones',
      'observaciones',
      'cerrada_por',
      'cerrada_en',
      'motivo_de_cierre',
      'anulada_por',
      'anulada_en',
      'motivo_de_anulacion',
      ...MARCAS,
    ],
  },
  'compras.lineas_de_ordenes': {
    sin: [],
    actualizarSolo: ['cantidad_cerrada', 'motivo_de_cierre', ...MARCAS],
  },
  'compras.versiones_de_ordenes': { sin: ['update', 'delete'] },
  // Un recibo no se cambia ni se borra: solo se anula.
  'compras.recepciones': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulada_por', 'anulada_en', 'motivo_de_anulacion', ...MARCAS],
  },
  'compras.lineas_de_recepciones': { sin: ['update', 'delete'] },
  // Lo facturado no se borra ni se cambia: se suelta.
  'compras.facturas_de_ordenes': {
    sin: ['delete'],
    actualizarSolo: [
      'vigente',
      'soltada_por',
      'soltada_en',
      'motivo_de_soltar',
      // Solo se apuntan: la liga de bodega de lo que llegó después de ligar.
      'factura_de_entrada_id',
      'ligas_de_bodega_posteriores',
      ...MARCAS,
    ],
  },
  'compras.excepciones': { sin: ['delete'], actualizarSolo: ['vigente', ...MARCAS] },
};
