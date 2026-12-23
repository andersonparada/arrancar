import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Las órdenes que Cultivos le pide a Activos fijos por sus plantaciones, que atiende por el mediador (CU-P23 = a). */
export interface ActivosDePlantaciones {
  /** Da de alta el activo de la plantación con el costo acumulado de su formación. Idempotente por plantación. */
  recibir(
    operador: Operador,
    pedido: { plantacionId: string; descripcion: string; localidadId: string; fecha: string; costoCentavos: number },
  ): Promise<{ activoId: string; claseDeActivoId: string }>;
  /** @throws ErrorEsperado de Activos fijos si ya se depreció o el mes cerró (`activo_con_libros_usados`…). */
  anular(operador: Operador, entrada: { plantacionId: string; motivo: string }): Promise<void>;
  darDeBaja(
    operador: Operador,
    entrada: { plantacionId: string; fecha: string; causa: string },
  ): Promise<{ bajaId: string }>;
}
