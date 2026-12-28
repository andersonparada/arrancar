import { comoPropietario } from './soporte/consultas-de-propietario.js';

export interface EmisionGuardada {
  impresiones: number;
  version_del_texto: number;
  actualizado_en: Date;
  actualizado_por: string | null;
  ordinaria_citada_numero: number | null;
  ordinaria_citada_anio: number | null;
  planillas_citadas: { tipo: string; numero: number; anio: number }[] | null;
}

/** Las emisiones guardadas de las constancias de una planilla de finiquito, tal como están en la base. */
export const emisionesDeLaConstancia = (planillaId: string) =>
  comoPropietario<EmisionGuardada>(
    `select e.impresiones, e.version_del_texto, e.actualizado_en, e.actualizado_por,
            e.ordinaria_citada_numero, e.ordinaria_citada_anio, e.planillas_citadas from planilla.emisiones_de_constancia e
       join planilla.recibos r on r.id = e.recibo_id where r.planilla_id = $1`,
    [planillaId],
  );

/** Las entradas `imprimir` de la auditoría de las constancias de una planilla. */
export const rastroDeLaConstancia = (planillaId: string) =>
  comoPropietario<{ id: string }>(
    `select a.id from core.auditoria a join planilla.recibos r on r.id::text = a.registro_id
      where r.planilla_id = $1 and a.recurso = 'planilla.constancias' and a.accion = 'imprimir'`,
    [planillaId],
  );
