import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { SolicitudDeConteo } from '../../servicios/tipos-de-dinero-guardado';
import { DENOMINACIONES, edicionDeArqueo, efectivoContado, unidadesDe } from '../edicion-de-arqueo';

export interface EdicionDeConteo {
  /** Por denominación: cuántos billetes o monedas hay. */
  cantidades: Record<string, string | number | null>;
  /** Vacío si contó quien lo anota. */
  contadoPor: string;
}

export const edicionDeConteo = (): EdicionDeConteo => ({ cantidades: {}, contadoPor: '' });

export const centavosContados = ({ cantidades }: EdicionDeConteo): number =>
  efectivoContado({ ...edicionDeArqueo(), cantidades });

export function erroresDeConteo({ cantidades }: EdicionDeConteo): Record<string, string> {
  const mal = DENOMINACIONES.some((denominacion) => unidadesDe(cantidades[denominacion]) === null);
  return mal ? { efectivo: 'Revise las casillas marcadas: van números enteros.' } : {};
}

export function solicitudDeConteo(edicion: EdicionDeConteo, clave: string): SolicitudDeConteo {
  const contadoPor = edicion.contadoPor.trim();
  return {
    efectivo: centavosATexto(centavosContados(edicion)),
    ...(contadoPor ? { contadoPor } : {}),
    claveDeIdempotencia: clave,
  };
}
