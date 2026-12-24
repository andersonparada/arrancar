import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';

/** Cómo la empresa quiere la renta en especie (`cultivos.renta_en_especie.*`, a nivel de empresa). */
export interface PoliticaDeRenta {
  /** La fecha contable del mes: su último día (sin pasar de hoy) o su primer día. */
  fechaContable: 'ultimo_dia' | 'primer_dia';
  /** Cómo se topa la renta «por cosecha»: por temporada (ciclos que se traslapan), por ciclo o solo con aviso. */
  topePorCosecha: 'por_temporada' | 'por_ciclo' | 'sin_tope_con_aviso';
  /** La renta en porcentaje se devenga al cosechar o se estima por mes y se ajusta contra la cosecha real. */
  porcentaje: 'a_la_cosecha' | 'estimado_mensual_con_ajuste';
  /** Al cerrar, la renta estimada por mes se ajusta sola contra la cosecha real o se exige corregirla a mano. */
  ajusteAlCerrar: 'automatico' | 'exigir_manual';
  /** Un mes fuera de la vida del ciclo se bloquea o solo se avisa. */
  fueraDeLaVidaDelCiclo: 'bloquear' | 'avisar';
  /** Un artículo distinto al de las rentas vigentes se confirma (avisar) o se bloquea. */
  articuloDistinto: 'avisar' | 'bloquear';
  /** Días desde el último devengo de un contrato a partir de los cuales el cierre propone un precio más reciente; 0 apaga el aviso. */
  diasParaDevengoAntiguo: number;
  /** Con qué se calcula lo cosechado de cada contrato; el ciclo copia la suya con su primera cosecha. */
  baseDeLaCosecha: BaseDeLaCosecha;
}

/** Un aviso de la renta: no impide registrarla. */
export interface AvisoDeRenta {
  codigo: string;
  mensaje: string;
}
