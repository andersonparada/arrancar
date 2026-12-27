import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Diagnostico, Parto, Servicio } from '../../servicios/reproduccion.api';
import type { Especie } from '../especies';
import { soloBovinos } from '../textos-por-especie';
import {
  NOMBRES_DE_METODO_DE_DIAGNOSTICO,
  NOMBRES_DE_RESULTADO,
  NOMBRES_DE_TIPO_DE_PARTO,
  NOMBRES_DE_TIPO_DE_SERVICIO,
} from './textos-de-reproduccion';

/**
 * Lo que se lee de un servicio en la historia: el tipo y, si se sabe, el padre. Solo en bovinos y búfalos es un «toro»;
 * en las demás especies (una yegua puede ser de un caballo o de un burro) se dice «macho».
 */
export function detalleDeServicio(servicio: Servicio, especie: Especie): string {
  const padre = soloBovinos([especie]) ? 'toro' : 'macho';
  const macho = servicio.toroArete ? `${padre} ${servicio.toroArete}` : servicio.toroExterno;
  return [NOMBRES_DE_TIPO_DE_SERVICIO[servicio.tipo], macho].filter(Boolean).join(' · ');
}

/** Lo que se lee de un diagnóstico: el resultado, los días de gestación y la fecha probable de parto. */
export function detalleDeDiagnostico(diagnostico: Diagnostico): string {
  const dias = diagnostico.diasDeGestacion === null ? null : `${diagnostico.diasDeGestacion} días de gestación`;
  const parto = diagnostico.fechaProbableDeParto
    ? `parto probable ${formatearFecha(diagnostico.fechaProbableDeParto)}`
    : null;
  return [
    NOMBRES_DE_RESULTADO[diagnostico.resultado],
    NOMBRES_DE_METODO_DE_DIAGNOSTICO[diagnostico.metodo],
    dias,
    parto,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Lo que se lee de un parto: el tipo, las crías y, si se anuló, el motivo. */
export function detalleDeParto(parto: Parto): string {
  const vivas = parto.criasVivas ? `${parto.criasVivas} ${parto.criasVivas === 1 ? 'viva' : 'vivas'}` : null;
  const muertas = parto.criasMuertas
    ? `${parto.criasMuertas} ${parto.criasMuertas === 1 ? 'muerta' : 'muertas'}`
    : null;
  const motivo = parto.motivoDeAnulacion ? `anulado: ${parto.motivoDeAnulacion}` : null;
  return [NOMBRES_DE_TIPO_DE_PARTO[parto.tipo], vivas, muertas, motivo].filter(Boolean).join(' · ');
}
