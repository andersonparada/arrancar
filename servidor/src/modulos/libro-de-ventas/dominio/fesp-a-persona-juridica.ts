import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { RegimenDelMes } from './regimen-de-la-empresa.js';
import type { TipoDeDocumento } from './tipos-de-documento.js';

const MAXIMO_DEL_MOTIVO = 300;

/** Una sociedad no puede ser la vendedora de una factura especial: hay que confirmarlo expresamente (§24.10-L2, I-16). */
export class FespAPersonaJuridica extends ReglaDeNegocioInfringida {
  readonly codigo = 'fesp_a_persona_juridica';

  constructor() {
    super(
      'La factura especial es para ventas de personas individuales (art. 52); una empresa persona jurídica no puede ser la vendedora. Confirme con su motivo si aun así debe registrarla.',
    );
  }
}

export class MotivoDeConfirmacionInvalido extends DatoInvalido {
  readonly codigo = 'motivo_de_confirmacion_invalido';

  constructor() {
    super(`Escriba el motivo de la confirmación (de 1 a ${MAXIMO_DEL_MOTIVO} caracteres).`);
  }
}

/**
 * El motivo de la confirmación si la factura especial recibida la registra una empresa persona jurídica en el mes del
 * documento; `null` si no hay nada que confirmar.
 * @throws FespAPersonaJuridica si falta la confirmación; MotivoDeConfirmacionInvalido si el motivo está vacío o pasa de 300.
 */
export function confirmacionDeFespDePersonaJuridica(
  tipo: TipoDeDocumento,
  regimen: RegimenDelMes,
  confirmar: { motivo: string } | null | undefined,
): string | null {
  if (tipo !== 'factura_especial_recibida' || regimen.tipoDePersona !== 'juridica') return null;
  if (!confirmar) throw new FespAPersonaJuridica();
  const motivo = confirmar.motivo.trim();
  if (motivo.length === 0 || motivo.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeConfirmacionInvalido();
  return motivo;
}
