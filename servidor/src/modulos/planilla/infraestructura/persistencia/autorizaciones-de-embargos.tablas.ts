import { boolean, foreignKey, jsonb, numeric, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import type {
  CambioAutorizado,
  CausaDeDevolucion,
  EntregaVista,
  EstadoDeAutorizacion,
  TipoDeAutorizacion,
} from '../../dominio/embargos/datos-de-autorizacion.js';
import {
  autoriaObligatoria,
  columnasDelDescuento,
  llaveDelDescuento,
  politicasDelDescuento,
} from './alcance-de-descuento.js';
import { reglasDeAutorizacion } from './autorizaciones-de-embargos.restricciones.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { resolucionesDeEmbargos } from './resoluciones-de-embargos.tablas.js';

/**
 * La única forma de autorizar algo sobre un embargo, siempre con una segunda persona
 * (`docs/modulos/diseno-planilla.md` §43.3 c). `linea_de_recibo_id` no lleva llave: un disparador revisa que la línea
 * sea de la orden, y las líneas de una planilla aprobada no se borran.
 */
export const autorizacionesDeEmbargos = esquemaPlanilla.table(
  'autorizaciones_de_embargos',
  {
    id: idPrimario(),
    ...columnasDelDescuento(),
    tipo: text().$type<TipoDeAutorizacion>().notNull(),
    resolucionId: uuid(),
    lineaDeReciboId: uuid(),
    monto: numeric({ precision: 14, scale: 2 }),
    /** Lo que el servidor midió al solicitar una liberación. */
    enDisputaMedido: numeric({ precision: 14, scale: 2 }),
    cambio: jsonb().$type<CambioAutorizado>(),
    /** La liberación o devolución que se retira. */
    dejaSinEfectoAId: uuid(),
    /** La orden que recibe lo reasignado; `descuentoId` es la que lo pierde. */
    ordenDestinoId: uuid(),
    /** Solo al devolver de más: por qué se devuelve. */
    causa: text().$type<CausaDeDevolucion>(),
    /** El documento que muestra el error que se corrige o se devuelve. */
    documentoDeRespaldo: text(),
    motivo: text().notNull(),
    estado: text().$type<EstadoDeAutorizacion>().notNull().default('solicitada'),
    resueltaPor: uuid(),
    resueltaEn: timestamp({ withTimezone: true }),
    motivoDeResolucion: text(),
    /** La copia de lo que vio quien autorizó una liberación; la escribe la base al autorizar. */
    entregaVista: text().$type<EntregaVista>(),
    receptorVisto: text(),
    cuentaVista: text(),
    beneficiarioVistoId: uuid(),
    receptorFijadoPorVisto: uuid(),
    /** La casilla de quien autoriza: revisó la resolución o el oficio. */
    documentoRevisado: boolean(),
    ...autoriaObligatoria(),
  },
  (t) => [
    unique('autorizaciones_de_embargos_id_empresa_unico').on(t.id, t.empresaId),
    llaveDelDescuento('autorizaciones_descuento_fk', t),
    foreignKey({
      name: 'autorizaciones_destino_fk',
      columns: [t.ordenDestinoId, t.empresaId],
      foreignColumns: [descuentosProgramados.id, descuentosProgramados.empresaId],
    }),
    foreignKey({
      name: 'autorizaciones_resolucion_fk',
      columns: [t.resolucionId, t.empresaId],
      foreignColumns: [resolucionesDeEmbargos.id, resolucionesDeEmbargos.empresaId],
    }),
    foreignKey({
      name: 'autorizaciones_deja_sin_efecto_fk',
      columns: [t.dejaSinEfectoAId, t.empresaId],
      foreignColumns: [t.id, t.empresaId],
    }),
    ...reglasDeAutorizacion(t),
    ...politicasDelDescuento(),
  ],
);
