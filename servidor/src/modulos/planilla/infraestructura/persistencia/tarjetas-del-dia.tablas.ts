import { boolean, jsonb, numeric, smallint, text, uuid, foreignKey } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo } from '../../../core/base-datos/columnas.js';
import type { FormaDePagoDeLabor } from '../../dominio/datos-de-labor.js';
import type { LugarDeTarjeta } from '../../dominio/dias-de-cuadrilla/lugar-de-la-tarjeta.js';
import type * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { asistenciasDelDia, diasDeCuadrilla, politicasDelDia, ubicacionDelDia } from './dias-de-cuadrilla.tablas.js';
import { llaveAlDia } from './dias.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llaveALaAsistencia, llaveALaNovedad } from './tarjetas-del-dia.llaves.js';
import { reglasDeRenglon, reglasDeTarjeta } from './tarjetas-del-dia.restricciones.js';

/** Una labor, su forma de pago y su lugar en un día (§7.3). `lugar` solo sirve para volver a abrir y proponer. */
export const tarjetasDelDia = esquemaPlanilla.table(
  'tarjetas_del_dia',
  {
    id: idPrimario(),
    ...ubicacionDelDia(),
    formaDeLaborId: uuid().notNull(),
    orden: smallint().notNull(),
    cadaUnoEnLoSuyo: boolean().notNull().default(false),
    modoDeCantidad: text().$type<datos.ModoDeCantidad>(),
    totalDelGrupo: numeric({ precision: 12, scale: 2 }),
    descripcion: text().notNull(),
    moduloDeRubro: text().$type<'cultivos'>(),
    lugar: jsonb().$type<LugarDeTarjeta>(),
    textoDelLugar: text(),
    /** Se escogió «Trabajo general» habiendo siembras: solo así se vuelve a proponer sin preguntar. */
    generalElegido: boolean().notNull().default(false),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeTarjeta(t), llaveAlDia('tarjetas_del_dia_dia_fk', t, diasDeCuadrilla), ...politicasDelDia()],
);

/** Una persona en una tarjeta, con la copia de cómo y a cuánto se le paga (§7.4). */
export const renglonesDelDia = esquemaPlanilla.table(
  'renglones_del_dia',
  {
    id: idPrimario(),
    ...ubicacionDelDia(),
    tarjetaId: uuid().notNull(),
    asistenciaId: uuid().notNull(),
    trabajadorId: uuid().notNull(),
    parte: numeric({ precision: 5, scale: 4 }).notNull(),
    horas: numeric({ precision: 5, scale: 2 }),
    cantidad: numeric({ precision: 10, scale: 2 }),
    forma: text().$type<FormaDePagoDeLabor>().notNull(),
    unidad: text(),
    usaJornalDeLaPersona: boolean().notNull(),
    precio: numeric({ precision: 14, scale: 4 }),
    precioDeLaborId: uuid(),
    precioPendiente: boolean().notNull().default(false),
    /** Los dos estimados los llena el costo estimado (PL-DIA-8b); ninguna respuesta del día los trae. */
    importeEstimado: numeric({ precision: 14, scale: 2 }),
    complementoEstimado: numeric({ precision: 14, scale: 2 }),
    /** Su parte de lo que la oficina pagó con un monto aparte: no lleva séptimo. */
    pagoAparteEstimado: numeric({ precision: 14, scale: 2 }),
    novedadId: uuid(),
    vigente: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...reglasDeRenglon(t),
    llaveAlDia('renglones_del_dia_dia_fk', t, diasDeCuadrilla),
    foreignKey({
      name: 'renglones_del_dia_tarjeta_fk',
      columns: [t.tarjetaId, t.diaId, t.empresaId],
      foreignColumns: [tarjetasDelDia.id, tarjetasDelDia.diaId, tarjetasDelDia.empresaId],
    }),
    llaveALaAsistencia('renglones_del_dia_asistencia_fk', t, asistenciasDelDia),
    llaveALaNovedad('renglones_del_dia_novedad_fk', t),
    ...politicasDelDia(),
  ],
);
