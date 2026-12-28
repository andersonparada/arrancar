import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_GANADERIA: EtiquetasDeConfiguracion = {
  'ganaderia.unidades.peso_para_mostrar': { kg: 'Kilogramos', lb: 'Libras' },
  'ganaderia.unidades.leche_para_mostrar': { litro: 'Litros', botella: 'Botellas' },
  'ganaderia.especies.habilitadas': {
    bovino: 'Bovinos',
    bubalino: 'Búfalos',
    porcino: 'Cerdos (todavía sin reproducción)',
    ovino: 'Ovejas',
    caprino: 'Cabras',
    ave: 'Aves (todavía sin huevos ni su retiro)',
    equino: 'Caballos',
    asnal: 'Burros',
    mular: 'Mulas y machos',
  },
  'ganaderia.conteos.alcance_predeterminado': { finca: 'Por finca', potrero: 'Por potrero' },
};
