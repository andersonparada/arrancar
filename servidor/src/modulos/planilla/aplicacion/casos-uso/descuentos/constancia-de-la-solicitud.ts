import type { ConstanciaDeDescuento } from '../../../dominio/datos-de-descuento.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import type { SolicitudDeDescuento } from '../../dto/descuento.dto.js';

const textoONulo = (texto: string | null | undefined): string | null => {
  const limpio = texto?.trim();
  return limpio ? limpio : null;
};

/**
 * La constancia escrita en la solicitud: `null` si no se escribió nada. El archivo escaneado no viaja en la solicitud: se
 * sube aparte y el dominio conserva el que ya tenía.
 * @throws DescuentoInvalido si hay número o fecha sin el tipo de constancia.
 */
export function constanciaDeLaSolicitud(
  solicitud: Pick<SolicitudDeDescuento, 'constanciaTipo' | 'constanciaNumero' | 'constanciaFecha'>,
): ConstanciaDeDescuento | null {
  const numero = textoONulo(solicitud.constanciaNumero);
  const fecha = solicitud.constanciaFecha ?? null;
  if (!solicitud.constanciaTipo) {
    if (numero === null && fecha === null) return null;
    throw new DescuentoInvalido('Elija el tipo de constancia que respalda el número o la fecha.');
  }
  return { tipo: solicitud.constanciaTipo, numero, fecha, archivoId: null };
}
