import { FUENTE_DE_ESQUEMAS, FUENTE_DEL_DISENO, porConfirmar, type DatoDeLaSat } from './dato.js';

interface DatoDelNucleo extends DatoDeLaSat {
  nombre: string;
}

const dato = (nombre: string, fuente = FUENTE_DE_ESQUEMAS): DatoDelNucleo => ({ ...porConfirmar(fuente), nombre });

/** Lo que toda factura usa: sin confirmarlo entero no hay operación real. */
export const NUCLEO_DEL_CATALOGO = [
  dato('el esquema del XML'),
  dato('los códigos de afiliación al IVA'),
  dato('las unidades gravables del IVA'),
  dato('los decimales de cada monto', FUENTE_DEL_DISENO),
  dato('los plazos de certificación y anulación', FUENTE_DEL_DISENO),
];

/** Códigos de unidad gravable del IVA: 1 con la tarifa del 12 %, 2 con 0 %. */
export const UNIDAD_GRAVABLE = { conTarifa: 1, sinTarifa: 2 } as const;

export const TARIFA_DE_IVA_EN_CENTESIMAS = 12;

export const DECIMALES = { impuesto: 6, precioUnitarioAjustado: 10 } as const;

/** `POR_CONFIRMAR`: no se conoce el código de la SAT; solo sirve con el certificador simulado. */
export const AFILIACION_DE_IVA = {
  general: 'GEN',
  pequeno_contribuyente: 'PEQ',
  agropecuario: 'POR_CONFIRMAR',
} as const;
