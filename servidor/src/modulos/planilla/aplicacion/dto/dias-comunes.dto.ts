/** Una persona con un día común en asueto o descanso, para resolverlo desde la planilla. */
export interface PersonaConDiaComunDto {
  trabajadorId: string;
  nombre: string;
  /** Las horas que se pagarían con recargo: las de su jornada según la parte que trabajó. */
  horas: string;
  medioAsueto: boolean;
  /** De un destajo, lo producido con su unidad: «40 cajas». */
  producido: string | null;
  /** Lo anotado desde una jornada o desde El día se corrige allí. */
  seCorrigeEn: 'jornada' | 'dia' | null;
  /** En una planilla aprobada, lo que se pagó de menos; solo con `planilla.montos.ver`. */
  diferencia?: string;
}

export interface FechaConDiasComunesDto {
  fecha: string;
  /** En un asueto no vale «descansó otro día». */
  esAsueto: boolean;
  /** Con lo anotado por adelantado: el recargo no se anota hasta que pase el día. */
  todaviaNoLlega: boolean;
  personas: PersonaConDiaComunDto[];
}

/** Recargos anotados en una fecha que ya no es de asueto ni de descanso: impiden aprobar. */
export interface FechaConRecargosDto {
  fecha: string;
  personas: { trabajadorId: string; nombre: string; horas: string; seCorrigeEn: 'jornada' | 'dia' | null }[];
}

/** Horas con recargo de quien trabajó a destajo, sin lo que produjo (PL-MED). */
export interface FechaConHorasSinProducirDto {
  fecha: string;
  personas: {
    trabajadorId: string;
    nombre: string;
    horas: string;
    /** Las unidades ya anotadas ese día sin decir la parte; nulo si no hay. */
    unidadesDelDia: string | null;
  }[];
}

/** Las unidades de un medio asueto que no se separaron en mañana y tarde (PL-MED). */
export interface FechaConUnidadesSinSepararDto {
  fecha: string;
  personas: {
    trabajadorId: string;
    nombre: string;
    /** El total del día; nulo si son de varios conceptos. */
    unidades: string | null;
    unidad: string | null;
    /** Las horas de su jornada de un día. */
    jornada: string;
    seCorrigeEn: 'jornada' | 'dia' | null;
    /**
     * Las horas con recargo ya anotadas ese día: las unidades pueden incluir las de la tarde. `contadas` es cuántas dicen
     * haber producido: no se pueden quitar más.
     */
    yaConRecargo: { horas: string; producido: string | null; contadas: string } | null;
    /** Un monto de salario extraordinario de la fecha sin responder; su cifra, solo con `planilla.montos.ver`. */
    montoPorResponder: { monto: string | null } | null;
    /** En una aprobada, lo que faltó con el reparto por horas; solo con `planilla.montos.ver`. */
    diferencia?: string;
  }[];
}
