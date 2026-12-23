/**
 * Con qué se calcula lo cosechado de un contrato de renta en porcentaje
 * (`cultivos.renta_en_especie.base_de_la_cosecha`): la parcela anotada en cada cosecha, o todo repartido por área.
 */
export type BaseDeLaCosecha = 'parcela_anotada' | 'area_sembrada';

export const BASES_DE_LA_COSECHA = ['parcela_anotada', 'area_sembrada'] as const;
