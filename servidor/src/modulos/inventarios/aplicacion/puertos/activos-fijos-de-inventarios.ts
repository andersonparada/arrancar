import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** El activo al que va una salida a obra o a mantenimiento, como lo dice Activos fijos. */
export interface ActivoDeUnaSalida {
  activoId: string;
  codigo: string;
  descripcion: string;
  estado: 'en_construccion' | 'en_uso' | 'dado_de_baja';
}

/**
 * Lo que Inventarios necesita de Activos fijos (`docs/modulos/diseno-inventarios.md` §4.3). Inventarios no depende de ese
 * módulo: todo va por el mediador y, con el módulo inactivo, no hay destinos de obra ni aviso del umbral.
 */
export interface ActivosFijosDeInventarios {
  /** Si Activos fijos está activo en la cuenta: de eso depende ofrecer los destinos de obra y mantenimiento. */
  estaActivo(operador: Operador): Promise<boolean>;
  /** Nulo si el activo no existe en la empresa. */
  obtenerActivo(operador: Operador, activoId: string): Promise<ActivoDeUnaSalida | null>;
  /** Suma lo que salió a un activo en construcción a su costo, en la misma transacción (rechaza el que no lo está). */
  recibirCosto(
    operador: Operador,
    datos: {
      activoId: string;
      documentoDeInventarioId: string;
      fecha: string;
      montoCentavos: number;
      claseDeCosto: 'construccion' | 'adquisicion';
    },
  ): Promise<void>;
  /** Avisa que la salida a obra se va a anular: Activos fijos anula su costo o lanza su error (que deshace todo). */
  avisarSalidaPorAnular(operador: Operador, datos: { documentoId: string; activoId: string }): Promise<void>;
  /** El umbral de capitalización en centavos, o `null` si no hay umbral o Activos fijos está inactivo (sin aviso). */
  umbralDeCapitalizacion(operador: Operador): Promise<number | null>;
}
