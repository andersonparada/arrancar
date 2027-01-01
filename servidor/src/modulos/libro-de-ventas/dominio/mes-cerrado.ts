/** El aviso de un documento cuyo mes ya cerró en Contabilidad: no se impide, se avisa antes de registrar. */
import { mesEnLetras, nombreDelMes } from './fechas-del-libro.js';
import type { RegimenDeIsr, RegimenDeIva } from './regimen-de-la-empresa.js';

export interface MesCerrado {
  fechaEmision: string;
  /** El primer día abierto en Contabilidad: ahí queda la partida. */
  partidaEn: string;
  regimenIva: RegimenDeIva | null;
  regimenIsr: RegimenDeIsr | null;
}

/**
 * Solo se nombran los impuestos que paga la empresa: el no afiliado no paga IVA, y el ISR va con el régimen general del
 * IVA o sin IVA. Vacío si no hay ninguno.
 */
function impuestosDe({ regimenIva, regimenIsr }: MesCerrado): string {
  const conIva = regimenIva !== 'no_afiliado';
  const conIsr = !!regimenIsr && regimenIsr !== 'exento' && (regimenIva === 'general' || !conIva);
  return [conIva && 'el IVA', conIsr && 'el ISR'].filter(Boolean).join(' y ');
}

const enMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function avisoDeMesCerrado(mes: MesCerrado): string {
  const { fechaEmision, partidaEn } = mes;
  const impuestos = impuestosDe(mes);
  const cambia = impuestos ? ` y cambia ${impuestos} de ese mes` : '';
  return (
    `${enMayuscula(mesEnLetras(fechaEmision))} ya está cerrado en Contabilidad. Esta factura entra al Libro de ventas ` +
    `de ${nombreDelMes(fechaEmision)}${cambia}; su partida queda en ` +
    `${nombreDelMes(partidaEn)}. Avise a su contador${impuestos ? ' antes de declarar' : ''}.`
  );
}
