import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Raza } from '../../servicios/razas.api';
import { NOMBRES_DE_ESPECIE } from '../especies';

/** Lo que muestra la tarjeta de la raza además de nombre, ya con formato. */
export const detallesDeRaza = (registro: Raza): DetalleDeRegistro[] => [
  { etiqueta: 'Especie', valor: NOMBRES_DE_ESPECIE[registro.especie] },
];
