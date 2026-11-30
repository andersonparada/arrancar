import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';

type Columnas = Record<
  | 'id'
  | 'empresaId'
  | 'numero'
  | 'anioDeNumero'
  | 'localidadId'
  | 'clase'
  | 'lado'
  | 'contraparteId'
  | 'contraparte'
  | 'fechaDeInicio'
  | 'fechaDeFin'
  | 'iusiACargoDe'
  | 'tipoDeDocumento'
  | 'documento'
  | 'archivoId'
  | 'inscrito'
  | 'fechaDeInscripcion'
  | 'datosDeInscripcion'
  | 'estado'
  | 'fechaDeTerminacion'
  | 'motivoDeTerminacion'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

/** La llave con la localidad, los destinos de las llaves de lo que cuelga del contrato, el número y los índices. */
export function llavesEIndicesDeContrato(t: Columnas) {
  return [
    foreignKey({
      name: 'contratos_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    unique('contratos_id_empresa_unico').on(t.id, t.empresaId),
    unique('contratos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
    unique('contratos_numero_unico').on(t.empresaId, t.anioDeNumero, t.numero),
    uniqueIndex('contratos_archivo_unico')
      .on(t.archivoId)
      .where(sql`${t.archivoId} is not null`),
    index('contratos_estado_fin_idx').on(t.empresaId, t.estado, t.fechaDeFin),
    index('contratos_localidad_idx').on(t.localidadId),
    index('contratos_contraparte_idx').on(t.contraparteId),
  ];
}

/** Las listas cerradas y los textos. */
function reglasDeListasYTextos(t: Columnas) {
  return [
    check('contratos_numero_positivo', sql`${t.numero} > 0`),
    check('contratos_clase_valida', sql`${t.clase} in ('arrendamiento', 'usufructo', 'comodato', 'aparceria', 'otro')`),
    check('contratos_lado_valido', sql`${t.lado} in ('recibido', 'otorgado')`),
    check('contratos_iusi_valido', sql`${t.iusiACargoDe} in ('arrendador', 'arrendatario')`),
    check(
      'contratos_tipo_de_documento_valido',
      sql`${t.tipoDeDocumento} is null or ${t.tipoDeDocumento} in ('escritura_publica', 'documento_privado', 'documento_privado_legalizado', 'verbal')`,
    ),
    check('contratos_estado_valido', sql`${t.estado} in ('vigente', 'terminado', 'anulado')`),
    check('contratos_contraparte_valida', sql`${textoRecortado(t.contraparte, 150)}`),
    check('contratos_documento_valido', sql`${textoRecortado(t.documento, 300)}`),
    check('contratos_datos_de_inscripcion_validos', sql`${textoRecortado(t.datosDeInscripcion, 150)}`),
    check('contratos_observaciones_validas', sql`${textoRecortado(t.observaciones, 500)}`),
  ];
}

/** Las fechas, la inscripción, la terminación y la anulación. */
function reglasDeEstado(t: Columnas) {
  return [
    check('contratos_fechas_ordenadas', sql`${t.fechaDeFin} is null or ${t.fechaDeFin} > ${t.fechaDeInicio}`),
    check('contratos_inscripcion_completa', sql`${t.inscrito} = (${t.fechaDeInscripcion} is not null)`),
    check(
      'contratos_terminacion_completa',
      sql`(${t.estado} = 'terminado') = (${t.fechaDeTerminacion} is not null) and (${t.fechaDeTerminacion} is not null) = (${t.motivoDeTerminacion} is not null)`,
    ),
    check('contratos_motivo_de_terminacion_valido', sql`${textoRecortado(t.motivoDeTerminacion, 300)}`),
    check(
      'contratos_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
    ),
    check('contratos_motivo_de_anulacion_valido', sql`${textoRecortado(t.motivoDeAnulacion, 300)}`),
  ];
}

/** Todas las reglas de forma del contrato; el dominio las repite para dar mensajes claros. */
export const reglasDeContrato = (t: Columnas) => [...reglasDeListasYTextos(t), ...reglasDeEstado(t)];
