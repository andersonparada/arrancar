import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import {
  MES_POR_OMISION_DE_LOS_PRIVADOS,
  MES_POR_OMISION_DEL_SECTOR_PUBLICO,
  OPCIONES_DE_MES,
} from './dominio/retenciones/mes-de-aplicacion.js';

const mesDeAplicacion = z.enum(OPCIONES_DE_MES);

/** Las dos opciones del mes en que se resta el IVA retenido (LV-9): auditadas, las cambia Soporte con motivo. */
const delMesDeAplicacion = [
  definirConfiguracion({
    clave: 'libro-de-ventas.retenciones.mes_de_aplicacion_del_iva',
    descripcion:
      'En qué mes se resta el IVA que retienen los clientes privados que son agentes. La ley pide el mes de la factura. Vale para las constancias que se anoten desde ahora.',
    esquema: mesDeAplicacion,
    predeterminado: MES_POR_OMISION_DE_LOS_PRIVADOS,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico',
    descripcion:
      'En qué mes se resta el IVA que retiene el Estado, que entrega la constancia al tramitar el pago. Vale para las constancias que se anoten desde ahora.',
    esquema: mesDeAplicacion,
    predeterminado: MES_POR_OMISION_DEL_SECTOR_PUBLICO,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
];

const porcentaje = z.number().min(0).max(100).multipleOf(0.01);

/**
 * Las variables de Libro de ventas (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §11.3). Las tasas de IVA y
 * retenciones se leen de las de Libro de compras. Las de la retención de la tarjeta se declaran en CXC-5t y el cálculo
 * del ICT llega en LV-7; aquí solo se declaran sus tasas.
 */
export const configuracionDeLibroDeVentas: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'libro-de-ventas.ict.tasa_general',
    descripcion: 'ICT sobre las ventas brutas del régimen primario y pecuario (%).',
    esquema: porcentaje,
    predeterminado: 1.5,
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.ict.tasa_exportacion',
    descripcion: 'ICT de ciertas exportaciones del régimen primario y pecuario (%).',
    esquema: porcentaje,
    predeterminado: 2,
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.ict.tasa_margen_bovino',
    descripcion: 'ICT sobre el margen del intermediario de bovinos (%).',
    esquema: porcentaje,
    predeterminado: 10,
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.pequeno_contribuyente.limites_anuales',
    descripcion:
      'Límite anual de ventas del pequeño contribuyente, en quetzales, por año (`{ "2026": 500285 }`); un año sin valor toma el último.',
    esquema: z.record(z.string().regex(/^\d{4}$/), z.number().positive()),
    predeterminado: { '2026': 500285 },
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.notas.meses_de_aviso_de_la_rebaja',
    descripcion:
      'Meses desde la factura pasados los cuales se avisa que la SAT podría no aceptar la rebaja de una nota de crédito.',
    esquema: z.number().int().min(1).max(60),
    predeterminado: 2,
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.destino.consumidor_final',
    descripcion:
      'A dónde va la venta a consumidor final: `sin_cartera` (no es cartera) o `cuentas_por_cobrar` (se controla como cualquier venta).',
    requiereModulo: 'cuentas-por-cobrar',
    esquema: z.enum(['sin_cartera', 'cuentas_por_cobrar']),
    predeterminado: 'sin_cartera',
    niveles: ['empresa', 'instalacion'],
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'libro-de-ventas.anticipos.tratamiento',
    descripcion:
      'Qué pasa al recibir el anticipo de un bien: `aviso` (se recuerda que la factura se emite al entregarlo) o `factura_obligatoria` (no se recibe sin factura; es política de la empresa). El de un servicio siempre lleva aviso.',
    requiereModulo: 'cuentas-por-cobrar',
    esquema: z.enum(['aviso', 'factura_obligatoria']),
    predeterminado: 'aviso',
    niveles: ['empresa'],
    publica: false,
  }),
  ...delMesDeAplicacion,
];
