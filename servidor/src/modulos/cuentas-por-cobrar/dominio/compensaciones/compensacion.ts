/**
 * Con qué se respalda que dos deudas se dieron por pagadas entre sí. La liquidación firmada es la de fábrica; la
 * escritura pública y el contrato de cuenta corriente llevan además su número y su fecha.
 */
export const TIPOS_DE_RESPALDO = ['liquidacion_firmada', 'escritura_publica', 'contrato_de_cuenta_corriente'] as const;
export type TipoDeRespaldo = (typeof TIPOS_DE_RESPALDO)[number];

export const LADOS_DE_COMPENSACION = ['por_cobrar', 'por_pagar'] as const;
export type LadoDeCompensacion = (typeof LADOS_DE_COMPENSACION)[number];

/** Lo que resultó del umbral de bancarización al registrar (lo llena el aviso, en COMP-2). */
export const AVISOS_DEL_UMBRAL = ['avisar', 'bloquear'] as const;
export type AvisoDelUmbral = (typeof AVISOS_DEL_UMBRAL)[number];

/** Un documento que la compensación rebajó, como quedó escrito al registrarla. */
export interface RenglonDeCompensacion {
  lado: LadoDeCompensacion;
  documentoId: string;
  etiqueta: string;
  montoCentavos: number;
  saldoAnteriorCentavos: number;
  /** La retención que el pago dio por descontada; cero en lo que se cobra. */
  retencionCentavos: number;
  /** Quien autorizó el pago del cargo; nulo en lo que se cobra. */
  autorizadoPor: string | null;
}

export const RECURSO_DE_COMPENSACIONES = 'cuentas-por-cobrar.compensaciones';

export const CORRELATIVO_DE_COMPENSACIONES = 'cuentas-por-cobrar.compensaciones';

export const MAXIMO_DE_DOCUMENTOS_POR_LADO = 100;

/** El número como se lee y como queda de referencia en el cobro y en el pago: `7/2026`, o `7` sin reinicio anual. */
export const numeroDeCompensacion = (numero: number, anio: number): string =>
  anio > 0 ? `${numero}/${anio}` : String(numero);
