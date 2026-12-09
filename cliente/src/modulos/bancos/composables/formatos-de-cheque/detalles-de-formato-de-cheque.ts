import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import type { FormatoDeChequeGuardado, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';

/** Lo que muestra la tarjeta de un formato además de su nombre. */
export function detallesDeFormatoDeCheque(
  registro: FormatoDeChequeGuardado,
  plantillas: readonly PlantillaDeCheque[],
): DetalleDeRegistro[] {
  const base = plantillas.find((plantilla) => plantilla.clave === registro.base)?.nombre ?? registro.base;
  const usos = registro.chequerasQueLoUsan;
  return [
    { etiqueta: 'Plantilla de fábrica', valor: `${base}, versión ${registro.versionDeBase}` },
    { etiqueta: 'Chequeras que lo usan', valor: String(usos) },
    {
      etiqueta: 'Prueba de alineación',
      valor:
        registro.probado && registro.probadoEn ? `Hecha el ${formatearFechaHora(registro.probadoEn)}` : 'Sin hacer',
    },
  ];
}

/** La marca junto al nombre de la tarjeta: lo más urgente para el operador (una versión nueva, o la prueba que falta). */
export function insigniaDelFormato(registro: FormatoDeChequeGuardado): string | undefined {
  if (registro.versionNueva) return 'Versión nueva';
  return registro.probado ? undefined : 'Sin probar';
}
