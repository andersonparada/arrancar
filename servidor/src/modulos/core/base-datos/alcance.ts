import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { empresaDeLaTransaccion, politicaPorEmpresa, rolAplicacion, usuarioDeLaTransaccion } from './columnas.js';

/** Dónde guarda un módulo las asignaciones de un recurso con alcance. */
export interface AlcanceDeRegistros {
  /** Clave del recurso, igual a la de `recursosConAlcance`: `empresas.localidades`. */
  recurso: string;
  /** Tabla de accesos, con esquema: `empresas.accesos_a_localidades`. */
  tablaDeAccesos: string;
  /** Tabla protegida, con esquema: `empresas.localidades`. */
  tablaDelRegistro: string;
  /** Columna de la tabla de accesos con el id del registro: `localidad_id`. */
  columna: string;
}

const alcanceTotalDelRecurso = (recurso: string) =>
  `'${recurso}' = any (string_to_array((select current_setting('app.alcance_total', true)), ','))`;

const paraAsignarDelRecurso = (recurso: string) =>
  `'${recurso}' = any (string_to_array((select current_setting('app.alcance_para_asignar', true)), ','))`;

/** Los datos van dentro de SQL crudo: solo se aceptan nombres simples. */
function validar(alcance: AlcanceDeRegistros, columnaDeLaTabla?: string): void {
  const tabla = /^[a-z_]+(\.[a-z_]+)?$/;
  const validos =
    /^[a-z0-9_.-]+$/.test(alcance.recurso) &&
    tabla.test(alcance.tablaDeAccesos) &&
    tabla.test(alcance.tablaDelRegistro) &&
    /^[a-z_]+$/.test(alcance.columna) &&
    (columnaDeLaTabla === undefined || /^[a-z_]+$/.test(columnaDeLaTabla));
  if (!validos) throw new Error(`Alcance inválido para las políticas: ${alcance.recurso}`);
}

/** Condición: alcance total del recurso o registro asignado al usuario en la empresa activa. */
function condicionDeAlcance(alcance: AlcanceDeRegistros, columna: string): string {
  return `${alcanceTotalDelRecurso(alcance.recurso)}
    or ${columna} in (
      select a.${alcance.columna} from ${alcance.tablaDeAccesos} a
      where a.empresa_id = (select ${empresaDeLaTransaccion})
        and a.usuario_id = (select ${usuarioDeLaTransaccion})
    )`;
}

const nombreDePolitica = (alcance: AlcanceDeRegistros) => `alcance_${alcance.recurso.replace(/[.-]/g, '_')}`;

/**
 * Políticas restrictivas de la tabla protegida (p. ej. `empresas.localidades`): ver, cambiar
 * y eliminar solo lo asignado al usuario (o con alcance total). Solo `select` se abre además
 * en la ventana de asignación (`app.alcance_para_asignar`); cambiar y eliminar nunca. **No** hay política de
 * `insert`: el registro nuevo aún no está asignado a nadie; crear lo limitan el permiso de
 * la ruta y la RLS por empresa, y el disparador `core.asignar_registro_al_creador` lo asigna.
 */
export const politicasDelRegistroConAlcance = (alcance: AlcanceDeRegistros, visibleSiempreSi?: string) => {
  validar(alcance);
  const condicion = sql.raw(condicionDeAlcance(alcance, 'id'));
  const lectura = `${paraAsignarDelRecurso(alcance.recurso)} or ${condicionDeAlcance(alcance, 'id')}`;
  const paraVer = sql.raw(visibleSiempreSi ? `${lectura} or (${visibleSiempreSi})` : lectura);
  const base = { as: 'restrictive', to: rolAplicacion } as const;
  return [
    pgPolicy('alcance_ver', { ...base, for: 'select', using: paraVer }),
    pgPolicy('alcance_cambiar', { ...base, for: 'update', using: condicion, withCheck: condicion }),
    pgPolicy('alcance_eliminar', { ...base, for: 'delete', using: condicion }),
  ];
};

/** El texto de la condición; con una sola columna es el de siempre (cambiarlo reescribiría las políticas de todos). */
function textoDeLaPolitica(alcance: AlcanceDeRegistros, columnas: readonly string[], opcional: boolean): string {
  columnas.forEach((columna) => validar(alcance, columna));
  const [principal, ...otras] = columnas as [string, ...string[]];
  const propia = condicionDeAlcance(alcance, principal);
  const alternas = otras.map((columna) => `(${condicionDeAlcance(alcance, columna)})`);
  const alcanzable = otras.length === 0 ? propia : [`(${propia})`, ...alternas].join('\n    or ');
  return opcional ? `${principal} is null or ${alcanzable}` : alcanzable;
}

function politicaSobreColumna(alcance: AlcanceDeRegistros, columnas: readonly string[], opcional: boolean) {
  const texto = sql.raw(textoDeLaPolitica(alcance, columnas, opcional));
  return pgPolicy(nombreDePolitica(alcance), {
    as: 'restrictive',
    for: 'all',
    to: rolAplicacion,
    using: texto,
    withCheck: texto,
  });
}

/**
 * Política restrictiva de una tabla que **apunta** a un registro con alcance (bodegas,
 * ventas…): solo se ven y escriben filas cuyo `columna` sea un registro asignado al usuario.
 */
export const politicaPorAlcance = (alcance: AlcanceDeRegistros, columna: string) =>
  politicaSobreColumna(alcance, [columna], false);

/**
 * Igual que `politicaPorAlcance`, y además la fila se ve y se escribe cuando cumple `alternativa` (SQL propio de la
 * tabla, escrito por el módulo, nunca por el usuario): p. ej. las ventas de la caja directa, que cada quien ve solo
 * las suyas aunque no tenga la caja asignada.
 */
export const politicaPorAlcanceOSi = (alcance: AlcanceDeRegistros, columna: string, alternativa: string) => {
  const texto = sql.raw(`(${textoDeLaPolitica(alcance, [columna], false)}) or (${alternativa})`);
  return pgPolicy(nombreDePolitica(alcance), {
    as: 'restrictive',
    for: 'all',
    to: rolAplicacion,
    using: texto,
    withCheck: texto,
  });
};

/** Igual que `politicaPorAlcance`, cuando la columna admite nulo: las filas sin registro se ven siempre. */
export const politicaPorAlcanceOpcional = (alcance: AlcanceDeRegistros, columna: string) =>
  politicaSobreColumna(alcance, [columna], true);

/**
 * Políticas de la tabla de accesos: `aislamiento_por_empresa` y las de escritura, que solo
 * se abren en la ventana de asignación (`app.alcance_para_asignar` con el recurso, que fija
 * `operadorParaAsignar` cuando el operador tiene el permiso de asignar). Ya no dependen de lo
 * que el usuario ve ni de su alcance total: quien asigna puede asignar cualquier registro de
 * la empresa activa (también a sí mismo). Sin la ventana, la tabla solo la escriben el
 * disparador `core.asignar_registro_al_creador` y las cascadas, que no pasan por RLS.
 *
 * **Regla que no se puede romper:** una tabla de accesos nunca lleva una política de `select`
 * con subconsulta; PostgreSQL detectaría recursión infinita (accesos → registro → accesos).
 */
export const politicasDeTablaDeAccesos = (alcance: AlcanceDeRegistros) => {
  validar(alcance);
  const condicion = sql.raw(paraAsignarDelRecurso(alcance.recurso));
  const base = { as: 'restrictive', to: rolAplicacion } as const;
  return [
    politicaPorEmpresa(),
    pgPolicy('asignar_para_asignar', { ...base, for: 'insert', withCheck: condicion }),
    pgPolicy('cambiar_para_asignar', { ...base, for: 'update', using: condicion, withCheck: condicion }),
    pgPolicy('quitar_para_asignar', { ...base, for: 'delete', using: condicion }),
  ];
};

/**
 * Igual que `politicaPorAlcanceOpcional`, pero la fila también se ve y se escribe con la bodega de una segunda columna
 * (`otraColumna`, nula casi siempre): la salida de un traslado la ve quien tiene el origen **o** el destino asignado,
 * porque el destino es quien la recibe.
 */
export const politicaPorAlcanceOpcionalOEn = (alcance: AlcanceDeRegistros, columna: string, otraColumna: string) =>
  politicaSobreColumna(alcance, [columna, otraColumna], true);
