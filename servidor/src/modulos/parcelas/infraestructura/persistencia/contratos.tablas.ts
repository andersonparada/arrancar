import { boolean, char, date, integer, numeric, smallint, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ClaseDeContrato,
  EstadoDeContrato,
  FormaDeRenta,
  LadoDeContrato,
  PeriodicidadDeRenta,
  QuienPagaElIusi,
  TipoDeDocumentoDeContrato,
} from '../../dominio/datos-de-contrato.js';
import { llavesEIndicesDeContrato, reglasDeContrato } from './contratos.restricciones.js';
import { esquemaParcelas } from './esquema.tablas.js';
import { reglasDeRentaDeContrato } from './renta-de-contratos.restricciones.js';

/**
 * Los contratos de tenencia (arrendamiento, usufructo, comodato, aparcería) sobre parcelas de una localidad. Además
 * de la seguridad por empresa (RLS), cada usuario solo ve los de las localidades que ve (así el alcance también
 * protege los montos). Nunca se borran con historia: se terminan o se anulan. El aviso de inscripción se calcula, no se
 * guarda (`dominio/aviso-de-inscripcion.ts`). El archivo del documento (`archivo_id`) es del recurso `parcelas.contratos`.
 */
export const contratos = esquemaParcelas.table(
  'contratos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** Del correlativo `parcelas.contratos`. */
    numero: integer().notNull(),
    anioDeNumero: integer().notNull().default(0),
    localidadId: uuid().notNull(),
    clase: text().$type<ClaseDeContrato>().notNull(),
    lado: text().$type<LadoDeContrato>().notNull(),
    /** El dominio exige que el tercero sea de la cuenta de la empresa. */
    contraparteId: uuid()
      .notNull()
      .references(() => terceros.id),
    /** El nombre como estaba al registrar. */
    contraparte: text().notNull(),
    fechaDeInicio: date({ mode: 'string' }).notNull(),
    /** El último día del contrato; nulo si es indefinido. */
    fechaDeFin: date({ mode: 'string' }),
    prorrogaAutomatica: boolean().notNull().default(false),
    formaDeRenta: text().$type<FormaDeRenta>(),
    periodicidad: text().$type<PeriodicidadDeRenta>(),
    montoPorPeriodo: numeric({ precision: 14, scale: 2 }),
    moneda: char({ length: 3 }).references(() => monedas.codigo),
    montoIncluyeIva: boolean(),
    cantidadPorPeriodo: numeric({ precision: 14, scale: 3 }),
    unidadDeEspecie: text(),
    porcentajeDeCosecha: numeric({ precision: 5, scale: 2 }),
    producto: text(),
    /** El artículo y la unidad de Inventarios de la renta en especie, si se eligieron; el texto se conserva. */
    articuloId: uuid(),
    unidadDeEspecieId: uuid(),
    diaDeVencimiento: smallint(),
    mesesDeRentaAnticipada: smallint().notNull().default(0),
    iusiACargoDe: text().$type<QuienPagaElIusi>().notNull().default('arrendador'),
    tipoDeDocumento: text().$type<TipoDeDocumentoDeContrato>(),
    documento: text(),
    archivoId: uuid().references(() => archivos.id),
    inscrito: boolean().notNull().default(false),
    fechaDeInscripcion: date({ mode: 'string' }),
    datosDeInscripcion: text(),
    estado: text().$type<EstadoDeContrato>().notNull().default('vigente'),
    fechaDeTerminacion: date({ mode: 'string' }),
    motivoDeTerminacion: text(),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesEIndicesDeContrato(t),
    ...reglasDeContrato(t),
    ...reglasDeRentaDeContrato(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
