import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_CUENTAS_POR_COBRAR: EtiquetasDeConfiguracion = {
  'cuentas-por-cobrar.compensaciones.al_llegar_al_umbral': {
    avisar: 'Avisar y pedir confirmación',
    bloquear: 'No registrarla',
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
