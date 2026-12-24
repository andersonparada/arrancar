/** Los datos del oficio de un embargo y de su recepción (`docs/modulos/diseno-planilla.md` §43.3). */
export const ORIGENES_DE_LA_HORA = ['cedula', 'sello', 'correo', 'declaracion'] as const;
export type OrigenDeLaHora = (typeof ORIGENES_DE_LA_HORA)[number];

/** Con `no_lo_dice` se retiene igual, pero no se entrega hasta que el juzgado diga a quién. */
export const ENTREGAS_ORDENADAS = ['al_beneficiario', 'a_una_cuenta', 'al_juzgado', 'no_lo_dice'] as const;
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

/** Lo que se puede contestar sobre el mismo expediente; «el nuevo total» siempre se rechaza (§43.6). */
export const RESPUESTAS_SOBRE_EL_EXPEDIENTE = [...CONTENIDOS_DEL_OFICIO, 'nuevo_total'] as const;
export type RespuestaSobreElExpediente = (typeof RESPUESTAS_SOBRE_EL_EXPEDIENTE)[number];

/** Los datos del oficio de un embargo, como se guardan. */
export interface DatosDelOficio {
  oficioNumero: string | null;
  oficioSinNumero: boolean;
  oficioFecha: string | null;
  /** Nombre y puesto de quien recibió el oficio. */
  recibidaPor: string | null;
  /** La hora es solo prueba: no ordena ni libera. */
  recibidaALas: string | null;
  origenDeLaHora: OrigenDeLaHora | null;
  entregaOrdenada: EntregaOrdenada | null;
  /** Con `al_beneficiario` lo pone la base: el nombre del tercero. */
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  queTraeElOficio: ContenidoDelOficio | null;
  inicioSegunElOficio: InicioSegunElOficio | null;
  rigeDesde: string | null;
  traeAtrasos: AtrasosDelOficio | null;
  montoDeAtrasos: string | null;
  alcanzaLoRetenido: AlcanceDeLoRetenido | null;
}

/** Lo que se escribe del oficio; todo opcional porque los demás descuentos no lo llevan. */
export type SolicitudDeOficio = {
  [Campo in Exclude<keyof DatosDelOficio, 'oficioSinNumero' | 'queTraeElOficio'>]?: DatosDelOficio[Campo] | undefined;
} & { oficioSinNumero?: boolean | undefined; queTraeElOficio?: RespuestaSobreElExpediente | null | undefined };
