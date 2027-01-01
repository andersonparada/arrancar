import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { AvisoDeCierreDeModulo } from '../../core/contratos/aviso-de-cierre.contratos.js';
import type { PendienteDelEjercicio } from '../../core/contratos/contabilidad.contratos.js';

/** Los pagos en «No sé todavía» con fecha en el rango. */
export interface PorAclarar {
  cantidad: number;
  montoCentavos: number;
}

export type AlCerrarElAnio = 'impide' | 'pide_motivo';

const quetzales = (centavos: number): string => {
  const [enteros = '0', decimales = '00'] = deCentavos(centavos).split('.');
  return `Q${enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimales}`;
};

/** En el mes solo avisa. */
export const avisoDelMes = ({ cantidad, montoCentavos }: PorAclarar): AvisoDeCierreDeModulo[] => [
  {
    codigo: 'compras_pagadas_por_aclarar',
    etiqueta: 'Pagos de compras que no dicen con qué se pagaron',
    cantidad,
    montoCentavos,
  },
];

export function pendienteDelAnio({ montoCentavos }: PorAclarar, alCerrar: AlCerrarElAnio): PendienteDelEjercicio[] {
  if (montoCentavos === 0) return [];
  const falta = `alta aclarar con qué se pagaron ${quetzales(montoCentavos)} en compras.`;
  const impide = alCerrar === 'impide';
  const mensaje = impide ? `No se puede cerrar el año: f${falta}` : `F${falta} Escriba el motivo para cerrar así.`;
  return [{ codigo: 'compras_pagadas_por_aclarar_en_el_anio', mensaje, impide }];
}
