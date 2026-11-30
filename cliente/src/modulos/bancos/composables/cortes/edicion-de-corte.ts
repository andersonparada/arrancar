import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CorteDeTarjeta, DatosDeCorte } from '../../servicios/cortes-de-tarjeta.api';

/** Lo que muestra cada campo de la ventana mientras se registra o corrige un corte. */
export interface EdicionDeCorte {
  abierta: boolean;
  id: string | null;
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  /** Como lo dice el estado de cuenta del emisor: positivo = lo que la empresa debe. */
  saldoAlCorte: string | number;
  pagoMinimo: string | number;
  pagoDeContado: string | number;
  observaciones: string;
}

const DIAS_DEL_MES = (anio: number, mes: number): number => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

/** Suma `dias` a una fecha `AAAA-MM-DD` sin depender de la zona horaria; vacío si la fecha no es válida. */
export function sumarDias(fecha: string, dias: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return '';
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** La fecha límite que se propone: el corte más los días para pagar de la tarjeta; vacía si falta alguno. */
export function fechaLimitePropuesta(fechaDeCorte: string, diasParaPagar: number | null | undefined): string {
  return diasParaPagar ? sumarDias(fechaDeCorte, diasParaPagar) : '';
}

/**
 * El corte que sigue al último registrado: el mismo día de corte del mes siguiente (el último día si el mes es más
 * corto). Vacío sin corte anterior o sin día de corte en la tarjeta: se escribe a mano.
 */
export function fechaDeCortePropuesta(
  ultimaFechaDeCorte: string | null,
  diaDeCorte: number | null | undefined,
): string {
  if (!ultimaFechaDeCorte || !diaDeCorte) return '';
  const [anio = 0, mes = 1] = ultimaFechaDeCorte.split('-').map(Number);
  const siguienteAnio = mes === 12 ? anio + 1 : anio;
  const siguienteMes = mes === 12 ? 1 : mes + 1;
  const dia = Math.min(diaDeCorte, DIAS_DEL_MES(siguienteAnio, siguienteMes));
  return `${siguienteAnio}-${String(siguienteMes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * Al cambiar la fecha de corte, la fecha límite sigue a la propuesta mientras el usuario no la haya cambiado a mano
 * (vacía o igual a la que se proponía con la fecha anterior); si la escribió él, se respeta.
 */
export function fechaLimiteAlCambiarElCorte(
  edicion: Pick<EdicionDeCorte, 'fechaDeCorte' | 'fechaLimiteDePago'>,
  fechaAnterior: string,
  diasParaPagar: number | null | undefined,
): string {
  const propuestaAnterior = fechaLimitePropuesta(fechaAnterior, diasParaPagar);
  const sigueLaPropuesta = edicion.fechaLimiteDePago === '' || edicion.fechaLimiteDePago === propuestaAnterior;
  return sigueLaPropuesta ? fechaLimitePropuesta(edicion.fechaDeCorte, diasParaPagar) : edicion.fechaLimiteDePago;
}

interface PropuestaDeCorte {
  fechaDeCorte: string;
  diasParaPagar?: number | null;
}

function edicionDeCorteNuevo(propuesta: PropuestaDeCorte = { fechaDeCorte: '' }): EdicionDeCorte {
  return {
    abierta: true,
    id: null,
    fechaDeCorte: propuesta.fechaDeCorte,
    fechaLimiteDePago: fechaLimitePropuesta(propuesta.fechaDeCorte, propuesta.diasParaPagar),
    saldoAlCorte: '',
    pagoMinimo: '',
    pagoDeContado: '',
    observaciones: '',
  };
}

/** La ventana abierta con los datos del corte, o con las fechas propuestas si es nuevo. */
export function edicionDeCorte(corte?: CorteDeTarjeta, propuesta?: PropuestaDeCorte): EdicionDeCorte {
  if (!corte) return edicionDeCorteNuevo(propuesta);
  return {
    abierta: true,
    id: corte.id,
    fechaDeCorte: corte.fechaDeCorte,
    fechaLimiteDePago: corte.fechaLimiteDePago,
    saldoAlCorte: textoDeEdicion(corte.saldoAlCorte),
    pagoMinimo: textoDeEdicion(corte.pagoMinimo),
    pagoDeContado: textoDeEdicion(corte.pagoDeContado),
    observaciones: textoDeEdicion(corte.observaciones),
  };
}

/** Lo que se manda al servidor: lo opcional vacío como `null`. */
export function datosDeCorte(edicion: EdicionDeCorte): DatosDeCorte {
  return {
    fechaDeCorte: edicion.fechaDeCorte,
    fechaLimiteDePago: edicion.fechaLimiteDePago,
    saldoAlCorte: textoDeEdicion(edicion.saldoAlCorte),
    pagoMinimo: textoONulo(edicion.pagoMinimo),
    pagoDeContado: textoONulo(edicion.pagoDeContado),
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** Lo que dice la lista de un corte: con conciliación (ya no se elimina), el que toca conciliar o aún sin conciliar. */
export function estadoDelCorte(corte: Pick<CorteDeTarjeta, 'id' | 'conciliacionId'>, siguienteId: string | null) {
  if (corte.conciliacionId) return 'Con conciliación';
  return corte.id === siguienteId ? 'Toca conciliar' : 'Sin conciliar';
}
