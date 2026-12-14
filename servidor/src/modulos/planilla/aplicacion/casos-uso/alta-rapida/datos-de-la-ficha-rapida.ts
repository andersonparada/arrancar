import type { DatosDeTrabajador } from '../../../dominio/datos-de-trabajador.js';
import type { SolicitudDeAltaRapida } from '../../dto/trabajador.dto.js';
import type { TerceroParaTrabajador } from '../../puertos/puertos-de-la-ficha.js';
import { MOTIVO_SIN_DOCUMENTO, MOTIVO_SIN_INSCRIPCION } from './motivos-de-alta-rapida.js';

interface AltaParaLaFicha {
  persona: SolicitudDeAltaRapida['personas'][number];
  tercero: TerceroParaTrabajador;
  lote: { solicitud: Pick<SolicitudDeAltaRapida, 'localidadId' | 'grupoDePagoId'> };
  codigo: string;
  afiliadoIgss: boolean;
}

/** Lo que el alta rápida no pide: se completa después. */
const SIN_COMPLETAR = {
  nacionalidad: 'GT',
  estadoCivil: null,
  hijos: null,
  numeroDeAfiliacion: null,
  formaDePago: 'efectivo',
  cuenta: null,
} as const;

/**
 * La ficha del alta rápida: lo mínimo para que cobre. Sin DPI no hay cuenta ni afiliación; con DPI y la empresa inscrita
 * entra afiliada en trámite. El resto se completa después (D22-17).
 */
export function datosDeLaFichaRapida(alta: AltaParaLaFicha): DatosDeTrabajador {
  const { persona, tercero, lote, codigo, afiliadoIgss } = alta;
  const motivoSinIgss = tercero.tieneDpi ? MOTIVO_SIN_INSCRIPCION : MOTIVO_SIN_DOCUMENTO;
  return {
    ...SIN_COMPLETAR,
    terceroId: tercero.id,
    codigo,
    sexo: persona.sexo,
    fechaDeNacimiento: persona.fechaDeNacimiento,
    esMadre: persona.esMadre ?? false,
    vecindadDepartamentoCodigo: persona.vecindadDepartamentoCodigo,
    vecindadMunicipioCodigo: persona.vecindadMunicipioCodigo,
    afiliadoIgss,
    motivoSinIgss: afiliadoIgss ? null : motivoSinIgss,
    localidadId: lote.solicitud.localidadId,
    grupoDePagoId: lote.solicitud.grupoDePagoId,
  };
}
