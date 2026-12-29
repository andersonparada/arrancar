import { rangoDeMeses } from './meses';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Presupuesto } from '../../servicios/presupuestos.api';

export const ESTADOS: Record<Presupuesto['estado'], string> = {
  borrador: 'Borrador (todavía se puede cambiar)',
  aprobado: 'En uso',
  cerrado: 'Cerrado',
};

export const detallesDePresupuesto = (registro: Presupuesto): DetalleDeRegistro[] => [
  { etiqueta: 'Meses', valor: rangoDeMeses(registro.mesInicial, registro.meses), largo: true },
  { etiqueta: 'Estado', valor: ESTADOS[registro.estado], largo: true },
];

/** El principal es el que responde por sus meses. */
export const insigniaDe = (registro: Presupuesto): string | undefined =>
  registro.esPrincipal ? 'Principal' : undefined;

export const descripcionDeFicha = (registro: Presupuesto): string =>
  [rangoDeMeses(registro.mesInicial, registro.meses), ESTADOS[registro.estado], insigniaDe(registro)]
    .filter(Boolean)
    .join(' · ');
