import type { RegimenDelMes } from '../regimen-de-la-empresa.js';
import { esDeFacturaEspecial, impuestoDeLaRegla, type ReglaDeRetencion } from './reglas-de-retencion.js';

export interface ValoracionDeUnaRetencion {
  esIndebida: boolean;
  avisos: string[];
}

export const AVISO_DEL_ESTADO_ENTRE_AGENTES =
  'Retención indebida: su empresa también es agente de retención del IVA y entre agentes no se retiene. Muéstrele al comprador su calidad de agente. Si ya tiene la constancia, regístrela y consulte con su contador.';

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

/** V-3 (Decreto 20-2006 art. 9): entre agentes no se retiene, salvo la operadora de tarjeta, que retiene siempre. */
function valorarEntreAgentes(regla: ReglaDeRetencion): ValoracionDeUnaRetencion {
  if (regla === 'iva_tarjeta') return { esIndebida: false, avisos: [] };
  if (regla === 'iva_sector_publico') return { esIndebida: true, avisos: [AVISO_DEL_ESTADO_ENTRE_AGENTES] };
  return {
    esIndebida: true,
    avisos: ['Retención indebida: entre agentes de retención del IVA no se retiene (Decreto 20-2006 art. 9).'],
  };
}

/**
 * Si una retención que el usuario informa es indebida y qué se le avisa (§3.5, §7.3, V-3). Se marca indebida si
 * contradice el régimen de la empresa en el mes (ISR a quien no es opcional simplificado, el 5 % a quien no es pequeño
 * contribuyente, el IVA general a un pequeño contribuyente) y, después, si es IVA a una empresa que también es agente.
 * La marca solo avisa: no bloquea ni cambia cifras. Las de la factura especial no se informan: se calculan.
 */
export function valorarRetencionInformada(regla: ReglaDeRetencion, regimen: RegimenDelMes): ValoracionDeUnaRetencion {
  const contradiccion = motivoDeLaContradiccion(regla, regimen);
  if (contradiccion) return { esIndebida: true, avisos: [`Retención indebida: ${contradiccion}`] };
  if (!regimen.esAgenteDeRetencionIva || impuestoDeLaRegla(regla) !== 'iva') return { esIndebida: false, avisos: [] };
  return valorarEntreAgentes(regla);
}
