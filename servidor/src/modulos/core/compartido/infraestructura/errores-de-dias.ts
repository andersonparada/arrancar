/** Lo que rechazan las restricciones y disparadores del día de la cuadrilla (PL-DIA-5a). */
export const UNICOS_DE_DIAS: Readonly<Record<string, string>> = {
  dias_de_cuadrilla_unico: 'Esa cuadrilla ya tiene anotado ese día. Pida ayuda a la oficina.',
  asistencias_del_dia_persona_unica: 'Esa persona está dos veces en el mismo día.',
  renglones_del_dia_unico: 'Esa persona está dos veces en la misma labor.',
  horarios_cortos_unico: 'Ya hay un horario de ese día desde esa fecha: anúlelo o escoja otra.',
};

export const PROTECCIONES_DE_DIAS: Readonly<Record<string, string>> = {
  dia_no_editable: 'Ese día, o esa parte del día, ya se anuló y no se puede cambiar.',
  dia_en_planilla_cerrada: 'Ese día ya está en una planilla aprobada o pagada y no se puede cambiar.',
  dia_no_cuadra: 'Lo repartido en las labores pasa de lo que la persona trabajó.',
  dia_sin_sus_novedades: 'No se pudo guardar el día completo. Vuelva a abrirlo y revise.',
  revision_sin_su_pago: 'Lo atendido del día necesita su pago: corrija la revisión antes de anularlo.',
  cuadrilla_con_dos_registros:
    'Esa cuadrilla ya tiene ese día anotado de otra forma (como jornada o como día). Pida a la oficina que lo revise.',
};

export const LLAVES_DE_DIAS: Readonly<Record<string, string>> = {
  dias_de_cuadrilla_cuadrilla_fk: 'La cuadrilla ya tiene días anotados: inactívela en lugar de eliminarla.',
  dias_de_cuadrilla_localidad_fk: 'La localidad ya tiene días de cuadrilla y no se puede eliminar.',
  dias_de_cuadrilla_grupo_fk: 'El grupo de pago ya tiene días de cuadrilla: inactívelo en lugar de eliminarlo.',
  asistencias_del_dia_trabajador_fk: 'El trabajador ya tiene días anotados y no se puede eliminar.',
  tarjetas_del_dia_forma_fk: 'Esa forma de pago ya se usó en un día: inactívela en lugar de eliminarla.',
  renglones_del_dia_precio_fk: 'Ese precio ya se usó en un día y no se puede eliminar.',
  horarios_cortos_cuadrilla_fk: 'Esa cuadrilla tiene un horario corto: ciérrela en lugar de eliminarla.',
  novedades_asistencia_del_dia_fk: 'La novedad del día no coincide con su asistencia.',
};
