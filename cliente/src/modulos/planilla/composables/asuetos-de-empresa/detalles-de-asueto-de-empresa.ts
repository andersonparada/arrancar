import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AsuetoDeEmpresa } from '../../servicios/asuetos-de-empresa.api';
import { MESES } from './edicion-de-asueto-de-empresa';

export const TEXTO_TODAS_LAS_LOCALIDADES = 'Todas las localidades';

/** Cuándo cae el asueto: «1 de mayo, todos los años» o la fecha concreta con el formato de la empresa. */
export function textoDeCuando(asueto: Pick<AsuetoDeEmpresa, 'repeticion' | 'mes' | 'dia' | 'fecha'>): string {
  if (asueto.repeticion === 'unica') return asueto.fecha ? formatearFecha(asueto.fecha) : '—';
  const mes = asueto.mes === null ? undefined : MESES[asueto.mes - 1];
  return mes && asueto.dia !== null ? `${asueto.dia} de ${mes}, todos los años` : '—';
}

/** Lo que muestra la tarjeta del asueto además de su nombre. */
export const detallesDeAsuetoDeEmpresa = (asueto: AsuetoDeEmpresa): DetalleDeRegistro[] => [
  { etiqueta: 'Localidad', valor: asueto.localidadNombre ?? TEXTO_TODAS_LAS_LOCALIDADES },
  { etiqueta: 'Cuándo', valor: textoDeCuando(asueto) },
  { etiqueta: 'Se paga', valor: asueto.medioDia ? 'Medio día' : 'Día completo' },
];

/** Los asuetos de todas las localidades primero, luego por localidad y nombre. */
export function ordenarAsuetos(asuetos: AsuetoDeEmpresa[]): AsuetoDeEmpresa[] {
  const clave = (asueto: AsuetoDeEmpresa) => asueto.localidadNombre ?? '';
  return [...asuetos].sort((a, b) => clave(a).localeCompare(clave(b), 'es') || a.nombre.localeCompare(b.nombre, 'es'));
}
