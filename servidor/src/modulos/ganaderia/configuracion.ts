import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { CATALOGO_DE_ESPECIES, ESPECIES, ESPECIES_DE_LA_FASE_1, type ParametrosDeEspecie } from './dominio/especies.js';

/** Un valor por especie; lo que la empresa no da, lo pone el catálogo (`parametroDeEspecie`). */
const porEspecie = z.partialRecord(z.enum(ESPECIES), z.number().int().positive());

/** Lo que el catálogo dice de la clave para las especies de la primera fase: es el valor por omisión. */
function delCatalogo(clave: keyof ParametrosDeEspecie): Record<string, number> {
  const valores = ESPECIES_DE_LA_FASE_1.flatMap((especie) => {
    const valor = CATALOGO_DE_ESPECIES[especie][clave];
    return valor === null ? [] : [[especie, valor] as const];
  });
  return Object.fromEntries(valores);
}

const unidades: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.unidades.peso_para_mostrar',
    descripcion: 'Unidad en que se muestran los pesos (se guardan en kg); en Guatemala el ganado se negocia por libra.',
    esquema: z.enum(['kg', 'lb']),
    predeterminado: 'lb',
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'ganaderia.unidades.litros_por_botella',
    descripcion: 'Litros que mide una botella de leche, para mostrar botellas.',
    esquema: z.number().positive(),
    predeterminado: 0.75,
    niveles: ['instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'ganaderia.unidades.leche_para_mostrar',
    descripcion: 'Unidad en que se muestra la leche: litros o botellas.',
    esquema: z.enum(['litro', 'botella']),
    predeterminado: 'litro',
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'ganaderia.carga.kg_por_unidad_animal',
    descripcion: 'Kilos que pesa una unidad animal (UA) para calcular la carga de un potrero.',
    esquema: z.number().positive(),
    predeterminado: 450,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];

const especies: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.especies.habilitadas',
    descripcion: 'Especies que maneja la empresa; el sistema solo acepta las que ya sabe manejar (bovinos y búfalos).',
    esquema: z.array(z.enum(ESPECIES_DE_LA_FASE_1)).min(1),
    predeterminado: [...ESPECIES_DE_LA_FASE_1],
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
];

const reproduccion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.reproduccion.dias_de_gestacion',
    descripcion: 'Días de gestación por especie (`{ "bovino": 283 }`); una especie sin valor toma el del catálogo.',
    esquema: porEspecie,
    predeterminado: delCatalogo('diasDeGestacion'),
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.reproduccion.dias_minimos_entre_partos',
    descripcion: 'Días mínimos entre dos partos por especie; un parto antes avisa de un posible error.',
    esquema: porEspecie,
    predeterminado: delCatalogo('diasMinimosEntrePartos'),
    niveles: ['instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.reproduccion.dias_para_diagnostico',
    descripcion: 'Días después del servicio en que toca palpar a la hembra, por especie (lista «Por palpar»).',
    esquema: porEspecie,
    predeterminado: delCatalogo('diasParaDiagnostico'),
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.reproduccion.dias_antes_del_parto_para_secar',
    descripcion: 'Días antes del parto en que toca secar a la hembra en lactancia, por especie (lista «Por secar»).',
    esquema: porEspecie,
    predeterminado: delCatalogo('diasAntesDelPartoParaSecar'),
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];

const categorias: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.categorias.dias_de_destete',
    descripcion: 'Días de edad al destete por especie; la cría pasa a la categoría de destete.',
    esquema: porEspecie,
    predeterminado: delCatalogo('diasDeDestete'),
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.categorias.meses_hembra_de_reemplazo',
    descripcion:
      'Meses de edad desde los que una hembra destetada se propone como novilla (de reemplazo), por especie.',
    esquema: porEspecie,
    predeterminado: delCatalogo('mesesHembraDeReemplazo'),
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.categorias.meses_macho_reproductor',
    descripcion: 'Meses de edad desde los que un macho se propone como toro (reproductor), por especie.',
    esquema: porEspecie,
    predeterminado: delCatalogo('mesesMachoReproductor'),
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
];

const indicadores: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.indicadores.meses_extra_para_vientre',
    descripcion:
      'Meses que se suman a los de reemplazo para que una novilla sin servicio, diagnóstico ni parto cuente como vientre en los indicadores reproductivos.',
    esquema: z.number().int().min(0).max(36),
    predeterminado: 6,
    niveles: ['empresa', 'cuenta', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.indicadores.incluir_en_sociedad',
    descripcion: 'Si el ganado en sociedad entra en los indicadores reproductivos (la finca lo maneja).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['empresa', 'cuenta', 'instalacion'],
    publica: false,
  }),
];

const cierre: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.cierre.tolerancia_de_edad_meses',
    descripcion:
      'Meses de tolerancia al revisar la categoría contra la edad al cerrar la carga inicial; con fecha de nacimiento estimada se aplica el doble.',
    esquema: z.number().int().min(0).max(24),
    predeterminado: 3,
    niveles: ['empresa', 'cuenta', 'instalacion'],
    publica: false,
  }),
];

const operacion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'ganaderia.ventas.dias_para_ligar_documento',
    descripcion:
      'Días después de la venta en que se marca en rojo la que sigue sin documento; aparece en «Ventas sin documento» desde el día siguiente, porque la ley exige el documento al entregar.',
    esquema: z.number().int().min(0).max(365),
    predeterminado: 15,
    niveles: ['empresa', 'instalacion'],
    publica: false,
  }),
  definirConfiguracion({
    clave: 'ganaderia.leche.control_por_vaca',
    descripcion:
      'Si se lleva el control lechero hembra por hembra (apagado por omisión: la leche se registra por día).',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa', 'instalacion'],
    publica: true,
  }),
];

/** Las variables del módulo (`docs/modulos/diseno-ganaderia.md` §11.4 y §22.4.2). */
export const configuracionDeGanaderia: DefinicionConfiguracion[] = [
  ...unidades,
  ...especies,
  ...reproduccion,
  ...categorias,
  ...indicadores,
  ...cierre,
  ...operacion,
];
