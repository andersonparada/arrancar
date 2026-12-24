/** Lo que Identidad pregunta sobre los dueños, dentro de la unidad de trabajo en curso. */
export interface ConsultaDeDuenos {
  /** Dueño vigente de cualquier empresa, también de las que no se ven desde aquí. */
  esDuenoVigente(usuarioId: string): Promise<boolean>;
}
