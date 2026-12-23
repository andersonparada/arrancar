/** Lo que un activo recién creado todavía no tiene: ocio, baja, libros, responsable con usuario y foto. */
export const SIN_HISTORIA = {
  ocioso: false,
  ociosoDesde: null,
  motivoDeOcio: null,
  fechaDeBaja: null,
  porcentajeFiscal: null,
  vidaUtilContableMeses: null,
  valorResidual: null,
  responsableUsuarioId: null,
  fotoArchivoId: null,
  moduloDeOrigen: null,
  origenId: null,
} as const;

/** Lo que un activo en construcción no tiene: uso, parámetros de depreciación ni marca de ocioso. */
export const SIN_USO = {
  fechaDeInicioDeUso: null,
  ocioso: false,
  ociosoDesde: null,
  motivoDeOcio: null,
  porcentajeFiscal: null,
  vidaUtilContableMeses: null,
  valorResidual: null,
} as const;

/** Desde cuándo se usa lo que nace en uso: su adquisición, o el inicio de la empresa si es posterior (AF-3d). */
export const primerDiaDeUso = (adquisicion: string, usoDesde: string | null): string =>
  usoDesde && usoDesde > adquisicion ? usoDesde : adquisicion;
