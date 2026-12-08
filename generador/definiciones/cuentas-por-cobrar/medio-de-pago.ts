import { definirRecurso, siNo, texto } from '../../src/definicion/indice.js';

/**
 * Medio de pago de Ventas y cobros (§9.2 de `docs/modulos/diseno-ventas-y-caja.md`): cómo se paga. Los cuatro de sistema
 * (efectivo, tarjeta, transferencia y cheque) se siembran de forma perezosa y no se eliminan (a mano, sobre lo generado).
 * Las tablas ya existen desde VYC-E1: no se usan las que genera el generador. Genere su código con:
 *   npm run generar -- recurso cuentas-por-cobrar/medio-de-pago
 */
export const recurso = definirRecurso({
  modulo: 'cuentas-por-cobrar',
  entidad: 'MedioDePago',
  plural: 'MediosDePago',
  textos: { singular: 'medio de pago', plural: 'medios de pago' },
  genero: 'masculino',
  alcance: 'empresa',
  pantalla: 'catalogo',
  seccion: 'administracion',
  icono: 'CreditCard',
  baja: 'inactivar',
  campos: {
    nombre: texto({ requerido: true, unico: true, largoMaximo: 60 }),
    esEfectivo: siNo(),
    pideReferencia: siNo(),
  },
});
