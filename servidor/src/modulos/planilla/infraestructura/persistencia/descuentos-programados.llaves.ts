import { foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { planillas } from './planillas.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'cuentaId'
  | 'trabajadorId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'conceptoId'
  | 'beneficiarioTerceroId'
  | 'movimientoId'
  | 'cubiertoEnPlanillaId'
  | 'constanciaArchivoId'
  | 'corregidoEnDescuentoId',
  AnyPgColumn
>;

/**
 * Las llaves de un descuento: ninguna borra en cascada (lo que ya se descontó no se pierde). La de la resolución de
 * cierre va en la migración `--custom`, como la del abono que cerró: su tabla ya depende de esta.
 */
export function llavesDeDescuento(t: Columnas) {
  return [...llavesDeLaPersona(t), ...llavesDeLaOperacion(t)];
}

/** La persona, el lugar, el grupo y el concepto del descuento. */
function llavesDeLaPersona(t: Columnas) {
  return [
    foreignKey({
      name: 'descuentos_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    foreignKey({
      name: 'descuentos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    foreignKey({
      name: 'descuentos_grupo_fk',
      columns: [t.grupoDePagoId, t.empresaId],
      foreignColumns: [gruposDePago.id, gruposDePago.empresaId],
    }),
    foreignKey({
      name: 'descuentos_concepto_fk',
      columns: [t.conceptoId, t.empresaId],
      foreignColumns: [conceptos.id, conceptos.empresaId],
    }),
  ];
}

/** El beneficiario, el pago del anticipo y la planilla que lo cubrió. */
function llavesDeLaOperacion(t: Columnas) {
  return [
    foreignKey({
      name: 'descuentos_beneficiario_fk',
      columns: [t.beneficiarioTerceroId, t.cuentaId],
      foreignColumns: [terceros.id, terceros.cuentaId],
    }),
    foreignKey({
      name: 'descuentos_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    foreignKey({
      name: 'descuentos_constancia_archivo_fk',
      columns: [t.constanciaArchivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    foreignKey({
      name: 'descuentos_cubierto_en_fk',
      columns: [t.cubiertoEnPlanillaId, t.empresaId],
      foreignColumns: [planillas.id, planillas.empresaId],
    }),
  ];
}
