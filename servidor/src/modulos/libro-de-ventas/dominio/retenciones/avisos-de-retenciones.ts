import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import { esDeFacturaEspecial, impuestoDeLaRegla, type ReglaDeRetencion } from './reglas-de-retencion.js';

export interface ValoracionDeUnaRetencion {
  esIndebida: boolean;
  avisos: string[];
}

export const AVISO_ENTRE_AGENTES =
  'Verifique si procede: entre agentes no se retiene, salvo excepciones por confirmar.';

const REGIMENES_DE_PEQUENO = ['pequeno_contribuyente', 'pequeno_contribuyente_electronico'];

/** Las de IVA que un agente practica a una empresa que no es pequeño contribuyente (la del 5 % es del pequeño). */
const esDeIvaGeneral = (regla: ReglaDeRetencion): boolean =>
  impuestoDeLaRegla(regla) === 'iva' && regla !== 'iva_pequeno_contribuyente' && !esDeFacturaEspecial(regla);

/** El motivo por el que la retención no corresponde a la empresa, o `null` si no hay contradicción clara con su régimen. */
function motivoDeLaContradiccion(regla: ReglaDeRetencion, regimen: RegimenDelMes): string | null {
  const { regimenIva, regimenIsr } = regimen;
  if (regla === 'isr_opcional_simplificado' && (regimenIsr === 'utilidades' || regimenIsr === 'exento')) {
    return 'La empresa no está en el régimen opcional simplificado del ISR: ese ISR no se le retiene.';
  }
  if (regla === 'iva_pequeno_contribuyente' && !REGIMENES_DE_PEQUENO.includes(regimenIva)) {
    return 'La retención del 5 % es solo para el pequeño contribuyente y la empresa no lo era en ese mes.';
  }
  if (esDeIvaGeneral(regla) && REGIMENES_DE_PEQUENO.includes(regimenIva)) {
    return 'El pequeño contribuyente solo sufre la retención del 5 %, no la del IVA general.';
  }
  return null;
}

/**
 * Si una retención que el usuario informa es indebida y qué se le avisa (§3.5, §7.3, V-3). Se marca indebida solo si
 * contradice el régimen de la empresa en el mes: ISR a quien no es opcional simplificado, el 5 % a quien no es
 * pequeño contribuyente, el IVA general a un pequeño contribuyente, o el IVA de un agente a una empresa que también es
 * agente (art. 9). La del sector público y la de la tarjeta a una empresa agente **no** se marcan: solo llevan el aviso
 * «Verifique si procede» (provisional, V-3). Las del IVA y del ISR de la factura especial no se informan: se calculan.
 */
export function valorarRetencionInformada(regla: ReglaDeRetencion, regimen: RegimenDelMes): ValoracionDeUnaRetencion {
  const contradiccion = motivoDeLaContradiccion(regla, regimen);
  if (contradiccion) return { esIndebida: true, avisos: [`Retención indebida: ${contradiccion}`] };
  if (!regimen.esAgenteDeRetencionIva || impuestoDeLaRegla(regla) !== 'iva') return { esIndebida: false, avisos: [] };
  if (regla === 'iva_sector_publico' || regla === 'iva_tarjeta') {
    return { esIndebida: false, avisos: [AVISO_ENTRE_AGENTES] };
  }
  return {
    esIndebida: true,
    avisos: ['Retención indebida: entre agentes de retención del IVA no se retiene (Decreto 20-2006 art. 9).'],
  };
}
