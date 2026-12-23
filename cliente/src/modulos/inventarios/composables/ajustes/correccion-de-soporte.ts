import type { LineaDeAjuste } from '../../servicios/ajustes.api';

/** Corregir el soporte de un faltante aprobado, o dejarlo sin soporte; las dos piden motivo. */
export interface EdicionDeCorreccion {
  linea: LineaDeAjuste | null;
  modo: 'corregir' | 'dejar';
  numero: string;
  fecha: string;
  archivo: File | null;
  motivo: string;
  /** Cambiar también las otras líneas que usan el mismo archivo. */
  tambienLasQueLoComparten: boolean;
}

export const correccionVacia = (): EdicionDeCorreccion => ({
  linea: null,
  modo: 'corregir',
  numero: '',
  fecha: '',
  archivo: null,
  motivo: '',
  tambienLasQueLoComparten: false,
});

export const correccionDe = (linea: LineaDeAjuste, modo: EdicionDeCorreccion['modo']): EdicionDeCorreccion => ({
  ...correccionVacia(),
  linea,
  modo,
  numero: linea.soporteNumero ?? '',
  fecha: linea.soporteFecha ?? '',
});

const sinCambios = ({ linea, numero, fecha, archivo }: EdicionDeCorreccion): boolean =>
  !archivo && numero.trim() === (linea?.soporteNumero ?? '') && fecha === (linea?.soporteFecha ?? '');

export function erroresDeCorreccion(edicion: EdicionDeCorreccion): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba el motivo: queda registrado en la auditoría.';
  if (edicion.modo === 'dejar') return errores;
  if (!edicion.numero.trim()) errores.soporteNumero = 'Escriba el número del acta o de la denuncia.';
  else if (sinCambios(edicion)) errores.soporteNumero = 'No cambió nada: corrija el número, la fecha o el archivo.';
  return errores;
}

/** Los nombres de las otras líneas que usan el mismo archivo; vacío si ninguna. */
export const nombresQueComparten = (linea: LineaDeAjuste, lineas: readonly LineaDeAjuste[]): string[] =>
  linea.comparteArchivoCon.map((posicion) => lineas[posicion - 1]?.articuloNombre ?? `línea ${posicion}`);
