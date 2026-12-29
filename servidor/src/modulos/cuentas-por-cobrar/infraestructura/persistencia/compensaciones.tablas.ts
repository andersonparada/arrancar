import { sql } from 'drizzle-orm';
import { boolean, check, date, foreignKey, integer, numeric, pgPolicy, text, unique, uuid } from 'drizzle-orm/pg-core';
import {
  autoria,
  deLaTransaccion,
  empresaDeLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicasDeSoloAgregarPorEmpresa,
  rolAplicacion,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  LADOS_DE_COMPENSACION,
  type AvisoDelUmbral,
  type LadoDeCompensacion,
  type TipoDeRespaldo,
} from '../../dominio/compensaciones/compensacion.js';
import { columnasDeAnulacion, columnasDeMoneda, lista } from './compartido.js';
import {
  indicesDeCompensacion,
  llavesDeCompensacion,
  restriccionesDeCompensacion,
} from './compensaciones.restricciones.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

const deLaEmpresa = sql.raw(`empresa_id = ${empresaDeLaTransaccion}`);

/** Leer, crear y cambiar por empresa, sin política de `delete`: una compensación nunca se borra. */
const politicasSinBorrar = () => [
  pgPolicy('leer_en_la_empresa', { as: 'permissive', for: 'select', to: rolAplicacion, using: deLaEmpresa }),
  pgPolicy('agregar_en_la_empresa', { as: 'permissive', for: 'insert', to: rolAplicacion, withCheck: deLaEmpresa }),
  pgPolicy('cambiar_en_la_empresa', {
    as: 'permissive',
    for: 'update',
    to: rolAplicacion,
    using: deLaEmpresa,
    withCheck: deLaEmpresa,
  }),
];

const columnasDeLasPartes = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  cuentaId: uuid().notNull().default(deLaTransaccion.cuenta()),
  terceroId: uuid().notNull(),
  clienteId: uuid().notNull(),
  proveedorId: uuid().notNull(),
  cobroId: uuid().notNull(),
  pagoId: uuid().notNull(),
  /** Solo si la contraseña la creó la compensación. */
  contrasenaCreadaId: uuid(),
};

const columnasDelAcuerdo = {
  numero: integer().notNull(),
  anioDeNumero: integer().notNull(),
  fecha: date().notNull(),
  monto: numeric({ precision: 14, scale: 2 }).notNull(),
  ...columnasDeMoneda(),
  referenciaDelAcuerdo: text().notNull(),
  tipoDeRespaldo: text().$type<TipoDeRespaldo>().notNull().default('liquidacion_firmada'),
  numeroDeRespaldo: text(),
  fechaDeRespaldo: date(),
  /** Obligatorio al fecharla en otro mes. */
  motivoDeLaFecha: text(),
  observaciones: text(),
  archivoId: uuid(),
  sinRetencionPorCobrarConfirmada: boolean().notNull().default(false),
  sinRetencionPorPagarConfirmada: boolean().notNull().default(false),
  avisoDelUmbral: text().$type<AvisoDelUmbral>(),
  sumaDelMes: numeric({ precision: 14, scale: 2 }),
  claveDeIdempotencia: uuid().notNull(),
  hashDelContenido: text().notNull(),
};

/**
 * Lo que se le debe a una persona o empresa compensado con lo que ella debe (COMP): baja a la vez cargos por cobrar y
 * por pagar del mismo tercero por el mismo monto, sin mover dinero. Sus dos mitades son un cobro y un pago de forma
 * `compensacion`; las llaves van de aquí hacia ellos, nunca al revés. Nunca se borra y solo se anula. Correlativo
 * `cuentas-por-cobrar.compensaciones`.
 */
export const compensaciones = esquemaCuentasPorCobrar.table(
  'compensaciones',
  {
    ...columnasDeLasPartes,
    ...columnasDelAcuerdo,
    estado: text().$type<'vigente' | 'anulado'>().notNull().default('vigente'),
    fechaDeAnulacion: date(),
    ...columnasDeAnulacion(),
    referenciaDeAnulacion: text(),
    anuladaPorErrorDeRegistro: boolean().notNull().default(false),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeCompensacion(t),
    ...indicesDeCompensacion(t),
    ...restriccionesDeCompensacion(t),
    ...politicasSinBorrar(),
  ],
);

/**
 * La constancia de qué documentos rebajó una compensación, como quedó al registrarla. Solo se agrega y se lee. El
 * documento no lleva llave: la constancia sobrevive a lo que después se anule, se traslade o se elimine.
 */
export const compensacionesRenglones = esquemaCuentasPorCobrar.table(
  'compensaciones_renglones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    compensacionId: uuid().notNull(),
    lado: text().$type<LadoDeCompensacion>().notNull(),
    documentoId: uuid().notNull(),
    etiqueta: text().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    saldoAnterior: numeric({ precision: 14, scale: 2 }).notNull(),
    retencion: numeric({ precision: 14, scale: 2 }).notNull().default('0'),
    autorizadoPor: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'compensaciones_renglones_compensacion_fk',
      columns: [t.compensacionId, t.empresaId],
      foreignColumns: [compensaciones.id, compensaciones.empresaId],
    }),
    unique('compensaciones_renglones_documento_unico').on(t.compensacionId, t.lado, t.documentoId),
    check('compensaciones_renglones_lado_valido', sql`${t.lado} in (${lista(LADOS_DE_COMPENSACION)})`),
    check(
      'compensaciones_renglones_montos',
      sql`${t.monto} > 0 and ${t.monto} <= ${t.saldoAnterior} and ${t.retencion} >= 0`,
    ),
    ...politicasDeSoloAgregarPorEmpresa(),
  ],
);
