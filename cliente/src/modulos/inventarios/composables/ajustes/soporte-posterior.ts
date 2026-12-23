import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';

/** El acta o la denuncia que llega después de aprobar un faltante; las reglas las valida el servidor. */
export interface EdicionDeSoporte {
  linea: LineaDeAjuste | null;
  numero: string;
  archivo: File | null;
}

export const LARGO_DEL_NUMERO = 60;

export const AVISO_DE_SOPORTE_TARDIO = 'Un acta hecha después puede no servir para el ISR. Consulte a su contador.';
export const AVISO_DE_FACTURA_DEL_FALTANTE =
  'El soporte no cambia el IVA. Si fue robo, caso fortuito o fuerza mayor, revise con su contador si aún debe facturarlo.';

export const soporteVacio = (): EdicionDeSoporte => ({ linea: null, numero: '', archivo: null });

export const soporteDeLaLinea = (linea: LineaDeAjuste): EdicionDeSoporte => ({
  linea,
  numero: linea.soporteNumero ?? '',
  archivo: null,
});

/** Un faltante que se aprobó sin soporte: lo dicen el estado y `conSoporte`, ambos del servidor. */
export const admiteCompletarSoporte = (
  ajuste: Pick<Ajuste, 'estado'>,
  linea: Pick<LineaDeAjuste, 'conSoporte'>,
): boolean => ajuste.estado === 'aprobado' && linea.conSoporte === false;

export function erroresDeSoporte({ numero, archivo }: EdicionDeSoporte): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!numero.trim()) errores.soporteNumero = 'Escriba el número del acta o de la denuncia.';
  if (!archivo) errores.archivo = 'Elija el archivo del acta o de la denuncia (PDF o foto).';
  return errores;
}
