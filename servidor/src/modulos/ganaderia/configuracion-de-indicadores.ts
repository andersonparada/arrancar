import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const todosLosNiveles = ['empresa', 'cuenta', 'instalacion'] as const;

/** Las variables de los indicadores reproductivos (`docs/modulos/diseno-ganaderia.md` §13). */
export const indicadores: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.indicadores.meses_extra_para_vientre',
    descripcion:
      'Meses que se suman a los de reemplazo para que una novilla sin servicio, diagnóstico ni parto cuente como vientre en los indicadores reproductivos.',
    esquema: z.number().int().min(0).max(36),
    predeterminado: 6,
    niveles: [...todosLosNiveles],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.indicadores.incluir_en_sociedad',
    descripcion: 'Si el ganado en sociedad entra en los indicadores reproductivos (la finca lo maneja).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: [...todosLosNiveles],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.indicadores.dias_maximos_de_intervalo',
    descripcion:
      'Días entre dos partos desde los que el intervalo se considera atípico: sale aparte y no entra al promedio de los indicadores.',
    esquema: z.number().int().min(180).max(3650),
    predeterminado: 1095,
    niveles: [...todosLosNiveles],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.indicadores.dias_maximos_abiertos',
    descripcion:
      'Días abiertos (del parto a la concepción) desde los que se considera atípico: sale aparte y no entra al promedio.',
    esquema: z.number().int().min(60).max(3650),
    predeterminado: 730,
    niveles: [...todosLosNiveles],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.indicadores.dias_abiertos_alerta',
    descripcion:
      'Días desde el parto a partir de los que una vaca vacía al cierre cuenta en la alerta de los indicadores.',
    esquema: z.number().int().min(30).max(3650),
    predeterminado: 150,
    niveles: [...todosLosNiveles],
    publica: false,
  }),
];
