export interface AvisoDeLaCuentaDto {
  id: string;
  suceso: 'fin_del_alta' | 'recuperacion';
  /** A quién se le cambió la contraseña. */
  sobre: string;
  motivo: string | null;
  ocurridoEn: Date;
  altaTerminadaEn: Date | null;
  recuperacionAnteriorEn: Date | null;
}

export interface PersonasDeLaCuentaDto {
  propietarioDelAlta: string | null;
  conAccesoTotal: string[];
  duenos: { empresa: string; nombre: string }[];
}

export interface AvisosPendientesDto {
  avisos: AvisoDeLaCuentaDto[];
  /** Solo para quien hoy tiene acceso total y tiene algo pendiente. */
  personas: PersonasDeLaCuentaDto | null;
}
