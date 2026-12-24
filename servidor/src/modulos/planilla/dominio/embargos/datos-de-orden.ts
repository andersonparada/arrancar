/** Los datos del oficio de un embargo y de su recepción (`docs/modulos/diseno-planilla.md` §43.3). */
export const ORIGENES_DE_LA_HORA = ['cedula', 'sello', 'correo', 'declaracion'] as const;
export type OrigenDeLaHora = (typeof ORIGENES_DE_LA_HORA)[number];

export const ENTREGAS_ORDENADAS = ['al_beneficiario', 'a_una_cuenta', 'al_juzgado'] as const;
export type EntregaOrdenada = (typeof ENTREGAS_ORDENADAS)[number];

/** Lo que trae un oficio nuevo cuando ya hay una orden vigente con el mismo expediente. */
export const CONTENIDOS_DEL_OFICIO = ['solo_el_aumento', 'otra_parte'] as const;
export type ContenidoDelOficio = (typeof CONTENIDOS_DEL_OFICIO)[number];

export const INICIOS_SEGUN_EL_OFICIO = ['fecha', 'no_lo_dice', 'no_esta_claro'] as const;
export type InicioSegunElOficio = (typeof INICIOS_SEGUN_EL_OFICIO)[number];

export const ATRASOS_DEL_OFICIO = ['si', 'no_los_ordena', 'no_esta_claro'] as const;
export type AtrasosDelOficio = (typeof ATRASOS_DEL_OFICIO)[number];

export const ALCANCES_DE_LO_RETENIDO = ['si', 'no', 'no_lo_dice'] as const;
export type AlcanceDeLoRetenido = (typeof ALCANCES_DE_LO_RETENIDO)[number];
