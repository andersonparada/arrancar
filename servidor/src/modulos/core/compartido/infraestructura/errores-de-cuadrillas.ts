/** Lo que rechazan los disparadores de las cuadrillas (`AR010`): el mensaje de la base es la clave. */
export const PROTECCIONES_DE_CUADRILLAS: Readonly<Record<string, string>> = {
  jornada_anulada: 'La jornada de la cuadrilla está anulada y no cambia: registre otra.',
  jornada_en_planilla_cerrada: 'La jornada ya se pagó en una planilla aprobada y no se puede cambiar.',
  reparto_no_editable: 'Ese reparto ya fue reemplazado y no cambia.',
  reparto_no_cuadra: 'El reparto no cuadra con la jornada: revise las personas, los jornales y las unidades.',
  reparto_fuera_de_alcance:
    'En el reparto anterior hay personas que usted no ve: pida que lo corrija alguien con acceso a todas.',
  reparto_sin_sus_novedades: 'Lo que se paga no coincide con el reparto de la jornada: corríjalo desde la jornada.',
};

/** Lo que una cuadrilla o una jornada usa no se elimina. */
export const LLAVES_DE_CUADRILLAS: Readonly<Record<string, string>> = {
  cuadrillas_localidad_fk: 'Alguna cuadrilla usa esta localidad: no se puede eliminar.',
  cuadrillas_grupo_fk: 'Alguna cuadrilla usa este grupo de pago: inactívelo en lugar de eliminarlo.',
  cuadrillas_puesto_fk: 'Alguna cuadrilla usa este puesto: inactívelo en lugar de eliminarlo.',
  cuadrillas_encargado_fk: 'El trabajador es encargado de una cuadrilla: cambie el encargado antes de eliminarlo.',
  cuadrillas_concepto_de_unidades_fk:
    'Alguna cuadrilla paga sus tareas con este concepto: inactívelo en lugar de eliminarlo.',
  cuadrillas_contratista_fk: 'El tercero es contratista de una cuadrilla: inactívelo en lugar de eliminarlo.',
  jornadas_de_cuadrilla_cuadrilla_fk: 'La cuadrilla ya tiene jornadas y no se puede eliminar: ciérrela.',
  jornadas_de_cuadrilla_localidad_fk: 'La localidad ya tiene jornadas de cuadrilla y no se puede eliminar.',
  jornadas_de_cuadrilla_grupo_fk: 'El grupo de pago ya tiene jornadas de cuadrilla: inactívelo en lugar de eliminarlo.',
  jornadas_de_cuadrilla_concepto_de_unidades_fk:
    'Alguna jornada de cuadrilla usa este concepto: inactívelo en lugar de eliminarlo.',
  asistentes_de_jornada_trabajador_fk:
    'El trabajador está en jornadas de cuadrilla y no se puede eliminar: termine su relación laboral.',
  novedades_asistente_fk: 'La novedad no corresponde a la persona de ese reparto.',
};

export const UNICOS_DE_CUADRILLAS: Readonly<Record<string, { mensaje: string; campo: string }>> = {
  cuadrillas_nombre_unico: {
    mensaje: 'Ya existe una cuadrilla con ese nombre. Si no la ve, pida acceso a quien administra las localidades.',
    campo: 'nombre',
  },
  asistentes_de_jornada_persona_unica: {
    mensaje: 'Esa persona ya está en el reparto de la jornada.',
    campo: 'asistentes',
  },
  jornadas_de_cuadrilla_origen_unico: {
    mensaje: 'Esa jornada ya llegó de su origen para esa cuadrilla.',
    campo: 'cuadrillaId',
  },
};
