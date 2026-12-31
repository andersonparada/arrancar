import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_CUENTAS_POR_COBRAR: EtiquetasDeConfiguracion = {
  'cuentas-por-cobrar.fel.nit_en_ventas_menores': {
    sugerir: 'Sugerirlo',
    no_mostrar: 'No mostrarlo',
    obligar: 'Pedirlo siempre',
  },
  'cuentas-por-cobrar.devoluciones.identificacion_del_saldo': {
    avisar: 'Avisar y dejar seguir',
    exigir: 'Exigirlo',
  },
  'cuentas-por-cobrar.intereses.sobre_lo_exento': {
    heredar: 'Hereda la exención de la venta',
    gravar: 'Gravarlo (en factura aparte)',
  },
  'cuentas-por-cobrar.fel.aviso_de_anulacion_a': {
    toda_la_cuenta: 'A todos los de acceso total de la cuenta',
    solo_la_empresa: 'Solo a los que entran a la empresa',
  },
  'cuentas-por-cobrar.fel.constancia_de_pago': {
    ofrecer: 'Ofrecerla',
    no_ofrecer: 'No ofrecerla',
  },
  'cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion': {
    avisar: 'Avisar y registrar',
    bloquear: 'No registrarlo',
  },
  'cuentas-por-cobrar.inventario.sin_existencia': {
    bloquear: 'Bloquear la venta',
    descarga_pendiente: 'Dejar por descargar',
  },
  'cuentas-por-cobrar.inventario.lote_vencido': {
    bloquear: 'Bloquearlo',
    autorizar: 'Salir con autorización',
  },
  'cuentas-por-cobrar.credito.al_exceder_limite': {
    avisar: 'Avisar y dejar seguir',
    pedir_permiso: 'Pedir permiso',
    bloquear: 'Bloquear',
  },
  'cuentas-por-cobrar.cierre.arqueo_ciego': {
    segun_usuarios: 'Según los usuarios de la caja',
    siempre: 'Siempre',
    nunca: 'Nunca',
  },
};
