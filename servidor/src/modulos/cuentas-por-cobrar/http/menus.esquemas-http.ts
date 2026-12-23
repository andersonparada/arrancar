import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  idObligatorio,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_RENGLONES_DE_MENU } from '../dominio/menu-del-dia.js';

const esquemaDeRenglon = z.object({
  productoId: idObligatorio(),
  precioDelDia: decimalOpcional(2),
  cupo: enteroOpcional(),
});

export const esquemaMenu = z.object({
  fecha: fechaObligatoria(),
  nombre: textoObligatorio(80),
  activo: z.boolean().default(true),
  renglones: z.array(esquemaDeRenglon).min(1, 'Agregue al menos un producto.').max(MAXIMO_DE_RENGLONES_DE_MENU),
});

export const esquemaParamsMenu = z.object({ menuId: z.uuid() });
export const esquemaConsultaDeMenus = z.object({ fecha: fechaObligatoria().optional() });

export type MenuSolicitado = z.infer<typeof esquemaMenu>;
export type ParamsMenu = z.infer<typeof esquemaParamsMenu>;
export type ConsultaDeMenus = z.infer<typeof esquemaConsultaDeMenus>;
