import type { PrecioDeLabor } from '../../servicios/labores.tipos';
import { lugarDelPrecio, type Formatos } from './detalles-de-labor';

export interface FilaDeHistorial {
  id: string;
  titulo: string;
  notas: string[];
  anulado: boolean;
}

function notasDe(precio: PrecioDeLabor, formatos: Formatos): string[] {
  const acuerdo = precio.acuerdoFirmadoEn ? `Acuerdo firmado el ${formatos.fecha(precio.acuerdoFirmadoEn)}` : null;
  const motivo = precio.motivo ? `Motivo: ${precio.motivo}` : null;
  const anulado = precio.motivoDeAnulacion ? `Anulado: ${precio.motivoDeAnulacion}` : null;
  return [motivo, acuerdo, anulado].filter((nota): nota is string => nota !== null);
}

/** El historial, del más reciente al más viejo. */
export function filasDelHistorial(precios: readonly PrecioDeLabor[], formatos: Formatos): FilaDeHistorial[] {
  return [...precios]
    .sort((a, b) => b.vigenteDesde.localeCompare(a.vigenteDesde))
    .map((precio) => ({
      id: precio.id,
      titulo: `${formatos.precio(precio.precio)} desde el ${formatos.fecha(precio.vigenteDesde)} · ${lugarDelPrecio(precio.localidadId, precio.localidadNombre)}`,
      notas: notasDe(precio, formatos),
      anulado: precio.estado === 'anulado',
    }));
}
