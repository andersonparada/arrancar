import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  CorreccionDeProteccion,
  DatosDeProteccion,
  ProteccionDeMaternidad,
  ReglasDeLactancia,
} from '../../servicios/proteccion-de-maternidad.api';

/** Registrar un aviso de embarazo o lactancia, o corregir uno (`id` con el registro; sin él, es uno nuevo). */
export interface EdicionDeProteccion {
  abierta: boolean;
  id: string | null;
  fechaDeAviso: string;
  fechaDeCertificacion: string;
  fechaProbableDeParto: string;
  fechaRealDeParto: string;
  fechaFinDeLactancia: string;
  /** Solo al corregir: por qué se corrige. Queda en la auditoría. */
  motivo: string;
  /** La última fecha de fin de lactancia que puso el sistema: si la persona no la cambió, se vuelve a proponer. */
  finPropuesto: string;
}

export const proteccionCerrada = (): EdicionDeProteccion => ({
  abierta: false,
  id: null,
  fechaDeAviso: '',
  fechaDeCertificacion: '',
  fechaProbableDeParto: '',
  fechaRealDeParto: '',
  fechaFinDeLactancia: '',
  motivo: '',
  finPropuesto: '',
});

export const proteccionNueva = (): EdicionDeProteccion => ({ ...proteccionCerrada(), abierta: true });

export const proteccionParaCorregir = (registro: ProteccionDeMaternidad): EdicionDeProteccion => ({
  ...proteccionCerrada(),
  abierta: true,
  id: registro.id,
  fechaDeAviso: registro.fechaDeAviso,
  fechaDeCertificacion: registro.fechaDeCertificacion ?? '',
  fechaProbableDeParto: registro.fechaProbableDeParto ?? '',
  fechaRealDeParto: registro.fechaRealDeParto ?? '',
  fechaFinDeLactancia: registro.fechaFinDeLactancia ?? '',
});

const partes = (fecha: string): [number, number, number] => {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return [anio, mes, dia];
};

/** La fecha `meses` meses después; si el día no existe en el mes de llegada, cae su último día (igual que el servidor). */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = partes(fecha);
  const indice = anio * 12 + (mes - 1) + meses;
  const anioNuevo = Math.floor(indice / 12);
  const mesNuevo = (indice % 12) + 1;
  const ultimo = new Date(Date.UTC(anioNuevo, mesNuevo, 0)).getUTCDate();
  const relleno = (n: number, largo: number) => String(n).padStart(largo, '0');
  return `${relleno(anioNuevo, 4)}-${relleno(mesNuevo, 2)}-${relleno(Math.min(dia, ultimo), 2)}`;
}

const esFechaCompleta = (fecha: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(fecha);

/** La fecha `dias` días después. */
function sumarDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = partes(fecha);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/**
 * La fecha de fin de la lactancia que se propone: los meses propuestos desde que la madre regresa a sus labores, es decir,
 * el parto real más el descanso posnatal (CT arts. 152 y 153). `null` si no hay parto o cifras de la ley.
 */
export function finDeLactanciaPropuesto(fechaRealDeParto: string, lactancia: ReglasDeLactancia | null): string | null {
  if (!esFechaCompleta(fechaRealDeParto) || lactancia === null || lactancia.mesesPropuestos <= 0) return null;
  return sumarMeses(sumarDias(fechaRealDeParto, lactancia.descansoPostnatalDias), lactancia.mesesPropuestos);
}

/**
 * Pone la propuesta del fin de la lactancia cuando se anota el parto real: solo si el campo está vacío o todavía tiene la
 * propuesta anterior. Lo que la persona escribió o cambió no se toca.
 */
export function conFinDeLactanciaPropuesto(
  edicion: EdicionDeProteccion,
  lactancia: ReglasDeLactancia | null,
): EdicionDeProteccion {
  const propuesta = finDeLactanciaPropuesto(edicion.fechaRealDeParto, lactancia);
  const sinTocar = edicion.fechaFinDeLactancia === '' || edicion.fechaFinDeLactancia === edicion.finPropuesto;
  if (!sinTocar) return edicion;
  return { ...edicion, fechaFinDeLactancia: propuesta ?? '', finPropuesto: propuesta ?? '' };
}

/** Lo que viaja al servidor: las fechas vacías se mandan como `null`. */
export function datosDeProteccion(edicion: EdicionDeProteccion): DatosDeProteccion {
  return {
    fechaDeAviso: edicion.fechaDeAviso,
    fechaDeCertificacion: textoONulo(edicion.fechaDeCertificacion),
    fechaProbableDeParto: textoONulo(edicion.fechaProbableDeParto),
    fechaRealDeParto: textoONulo(edicion.fechaRealDeParto),
    fechaFinDeLactancia: textoONulo(edicion.fechaFinDeLactancia),
  };
}

export const correccionDeProteccion = (edicion: EdicionDeProteccion): CorreccionDeProteccion => ({
  ...datosDeProteccion(edicion),
  motivo: edicion.motivo.trim(),
});
