const OBRA = 'es de una obra que ya está en uso o se dio de baja. Se guarda, pero';

/** Los textos según lo que se registra y los módulos activos (INV-SF, revisión del código). */
export const AVISOS_DE_OBRA_EN_USO = {
  costo: {
    conContabilidad: `Parte de este costo ${OBRA} su contador debe hacer la partida.`,
    soloActivosFijos: `Parte de este costo ${OBRA} no se sumó al activo: revise si debe registrarlo en Activos fijos.`,
  },
  rebaja: {
    conContabilidad: `Parte de esta rebaja ${OBRA} su contador debe hacer la partida.`,
    soloActivosFijos: `Parte de esta rebaja ${OBRA} el costo del activo no bajó: consulte a su contador.`,
  },
} as const;

export interface CambioSobreObras {
  obrasEnUso?: readonly string[];
  registro: keyof typeof AVISOS_DE_OBRA_EN_USO;
  conContabilidad: boolean;
  conActivosFijos: boolean;
}

/**
 * Lo que se le dice a quien registra un costo adicional o una rebaja cuando una obra ya no lo recibe (B-P3 de
 * CT-INV-b). Sin Contabilidad ni Activos fijos no hay nada que hacer con la obra.
 */
export function avisosDeObraEnUso(cambio: CambioSobreObras): string[] {
  if (!cambio.obrasEnUso?.length) return [];
  const textos = AVISOS_DE_OBRA_EN_USO[cambio.registro];
  if (cambio.conContabilidad) return [textos.conContabilidad];
  return cambio.conActivosFijos ? [textos.soloActivosFijos] : [];
}
