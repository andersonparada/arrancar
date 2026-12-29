import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Un módulo que clasifica una tabla las clasifica todas. Solo los dibujos se limitan: su forma no se edita. */
export const RESTRICCIONES_DE_PARCELAS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'parcelas.contratos': null,
  'parcelas.cuotas_de_renta': null,
  // Conserva `delete`, que solo usa Eliminar parcela.
  'parcelas.dibujos': {
    sin: [],
    actualizarSolo: [
      'en_el_plano',
      'estado',
      'anulado_en',
      'anulado_por',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'parcelas.mediciones': null,
  'parcelas.parcelas': null,
  'parcelas.parcelas_de_contratos': null,
  'parcelas.parcelas_de_inmuebles': null,
  'parcelas.tipos_de_parcela': null,
  'parcelas.usos': null,
};
