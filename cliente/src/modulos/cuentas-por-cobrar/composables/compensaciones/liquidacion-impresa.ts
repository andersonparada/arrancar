import { formatearFecha, formatearMonto, formatearNit } from '@/modulos/core/utilidades/formato';
import type { CompensacionConDetalle } from '../../servicios/tipos-de-compensaciones';

export const LEYENDA_DEL_CONTADOR = 'Cada parte debe confirmar con su contador el respaldo fiscal.';

export interface Parte {
  nombre: string;
  nit: string | null;
}

const conNit = ({ nombre, nit }: Parte): string => (nit ? `${nombre}, NIT ${formatearNit(nit)}` : nombre);

/** Lo que las dos partes firman, en una frase que se entiende sin saber contabilidad. */
export const textoDelAcuerdo = (compensacion: CompensacionConDetalle, empresa: Parte): string =>
  `El ${formatearFecha(compensacion.fecha)}, ${conNit(empresa)}, y ${conNit(compensacion)}, ` +
  `acuerdan dar por pagados entre sí ${formatearMonto(compensacion.monto)} de lo que se deben, sin entrega de dinero. ` +
  `Cada quien queda debiendo lo que dice la columna «Queda».`;

export const ladosImpresos = ({ porCobrar, porPagar, nombre }: CompensacionConDetalle, empresa: string) => [
  { titulo: `Lo que ${nombre} le debía a ${empresa}`, renglones: porCobrar },
  { titulo: `Lo que ${empresa} le debía a ${nombre}`, renglones: porPagar },
];
