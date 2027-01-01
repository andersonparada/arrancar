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

/** Solo se nombran los impuestos del régimen de la empresa. */
const impuestosDe = ({ regimenIva, regimenIsr }: MesCerrado) =>
  regimenIva === 'general' && regimenIsr && regimenIsr !== 'exento' ? 'el IVA y el ISR' : 'el IVA';

const enMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function avisoDeMesCerrado(mes: MesCerrado): string {
  const { fechaEmision, partidaEn } = mes;
  return (
    `${enMayuscula(mesEnLetras(fechaEmision))} ya está cerrado en Contabilidad. Esta factura entra al Libro de ventas ` +
    `de ${nombreDelMes(fechaEmision)} y cambia ${impuestosDe(mes)} de ese mes; su partida queda en ` +
    `${nombreDelMes(partidaEn)}. Avise a su contador antes de declarar.`
  );
}
