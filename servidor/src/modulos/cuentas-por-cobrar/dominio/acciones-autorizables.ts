/** Acciones que una segunda persona autoriza (§4.8, §24.8-M y SEG-NC3). Las acepta la restricción de la tabla. */
export const ACCIONES_AUTORIZABLES = [
  'anular_venta',
  'anular_recibo',
  'anular_arqueo',
  'retiro',
  'gasto',
  'descuento',
  'exceder_limite',
  'devolver_otro_medio',
  'aceptar_turno',
  'aceptar_devolucion',
  'anular_cobro_directo',
  'cobro_directo_sobre_tope',
  'devolver_saldo_directo',
  'apagar_funcion',
  'retrofechar_a_anio_cerrado',
  'vender_lote_vencido',
  'devolver_con_aprobacion',
  'corregir_deposito',
  'devolver_venta',
  'anular_devolucion_de_venta',
  'cerrar_sin_factura',
  'rebajar_venta',
] as const;
export type AccionAutorizable = (typeof ACCIONES_AUTORIZABLES)[number];

/** Las que ya se pueden pedir. */
export const ACCIONES_SOLICITABLES = [
  'anular_venta',
  'anular_recibo',
  'anular_arqueo',
  'retiro',
  'gasto',
  'descuento',
  'exceder_limite',
  'devolver_otro_medio',
  'aceptar_turno',
  'aceptar_devolucion',
  'anular_cobro_directo',
  'cobro_directo_sobre_tope',
  'devolver_saldo_directo',
  'apagar_funcion',
  'retrofechar_a_anio_cerrado',
  'vender_lote_vencido',
  'devolver_con_aprobacion',
  'corregir_deposito',
  'devolver_venta',
  'anular_devolucion_de_venta',
  'cerrar_sin_factura',
  'rebajar_venta',
] as const satisfies readonly AccionAutorizable[];
export type AccionSolicitable = (typeof ACCIONES_SOLICITABLES)[number];

/** Qué exige cada acción de quien la autoriza. */
export interface ReglaDeAccion {
  /** Permiso que debe tener quien autoriza; `null` si basta con usar la caja (aceptar un turno). */
  permiso: string | null;
  /** Nunca se autoaprueba, aunque sea el único con el permiso. */
  soloOtraPersona: boolean;
  /** Si es una anulación: al autoaprobarla se responde `autoanulacion_no_permitida`. */
  esAnulacion: boolean;
  /** Permisos que además dependen de la operación: de cada grupo, al menos uno. */
  exigencias?: readonly (readonly string[])[];
  /** Quienes no pueden autorizarla (cobraron ese dinero). */
  vetados?: readonly string[];
}

const P = 'cuentas-por-cobrar';

const regla = (permiso: string | null, cambios: Partial<ReglaDeAccion> = {}): ReglaDeAccion => ({
  permiso,
  soloOtraPersona: false,
  esAnulacion: false,
  ...cambios,
});

const anulacion = (permiso: string): ReglaDeAccion => regla(permiso, { esAnulacion: true });

/** El permiso de cada acción es el de hacerla por cuenta propia (el tope lo cobra la caja, no el permiso). */
export const REGLAS_DE_ACCION: Readonly<Record<AccionSolicitable, ReglaDeAccion>> = {
  anular_venta: anulacion(`${P}.ventas.anular`),
  anular_recibo: anulacion(`${P}.pagos.anular`),
  anular_arqueo: anulacion(`${P}.arqueos.anular`),
  anular_cobro_directo: anulacion(`${P}.cobros.anular`),
  // Corregir pide los dos permisos, también a quien autoriza.
  corregir_deposito: regla(`${P}.cobros.anular-deposito-de-efectivo`, {
    esAnulacion: true,
    exigencias: [[`${P}.cobros.depositar-efectivo`]],
  }),
  retiro: regla(`${P}.movimientos.retirar`),
  gasto: regla(`${P}.movimientos.gastar`),
  descuento: regla(`${P}.ventas.descontar`),
  exceder_limite: regla(`${P}.ventas.exceder-limite`),
  devolver_otro_medio: anulacion(`${P}.ventas.anular`),
  // La devolución de parte de una venta: con la regla de anular (nadie se la autoriza solo si hay otra persona).
  devolver_venta: anulacion(`${P}.ventas.devolver`),
  anular_devolucion_de_venta: anulacion(`${P}.ventas.anular-devolucion`),
  // La rebaja sin devolver (y dejar sin efecto un cobro): bajan la deuda, como una devolución.
  rebajar_venta: anulacion(`${P}.notas-de-venta.crear`),
  cobro_directo_sobre_tope: regla(`${P}.cobros.directo`),
  apagar_funcion: regla(`${P}.funciones.configurar`),
  retrofechar_a_anio_cerrado: regla(`${P}.ventas.retrofechar`),
  // Vender vencido siempre lo autoriza otra persona: la ley prohíbe venderlo al público.
  vender_lote_vencido: regla(`${P}.ventas.autorizar-vencido`, { soloOtraPersona: true }),
  devolver_saldo_directo: regla(`${P}.devoluciones.crear`, { soloOtraPersona: true }),
  // Sus permisos salen de la devolución (Bancos y, si hubo cobro directo, quién cobró).
  devolver_con_aprobacion: regla(null, { soloOtraPersona: true }),
  // Lo autoriza otra persona; el dueño puede solo (§8 de CXC-DG).
  cerrar_sin_factura: regla(`${P}.ventas.cerrar-sin-factura`, { soloOtraPersona: true }),
  aceptar_turno: regla(null, { soloOtraPersona: true }),
  aceptar_devolucion: regla(null, { soloOtraPersona: true }),
};

/** Anular una venta de un turno cerrado o de un día anterior exige a quien autoriza su permiso propio (§24.8-M.1). */
const ANULAR_VENTA_DEL_PASADO = anulacion(`${P}.ventas.anular-turno-cerrado`);

/** Anular un recibo de un turno cerrado exige su permiso propio (§6.3). */
const ANULAR_RECIBO_DEL_PASADO = anulacion(`${P}.pagos.anular-turno-cerrado`);

/** La regla que rige una solicitud: la de su acción, o la más estricta si anula algo del pasado. */
export function reglaDeLaSolicitud(solicitud: { accion: AccionSolicitable; delPasado?: boolean }): ReglaDeAccion {
  const deVenta = solicitud.accion === 'anular_venta' || solicitud.accion === 'devolver_otro_medio';
  if (deVenta && solicitud.delPasado) return ANULAR_VENTA_DEL_PASADO;
  if (solicitud.accion === 'anular_recibo' && solicitud.delPasado) return ANULAR_RECIBO_DEL_PASADO;
  return REGLAS_DE_ACCION[solicitud.accion];
}

/** Cuánto vale una autorización antes de usarse (§4.8). */
export const VIGENCIA_DE_AUTORIZACION_EN_SEGUNDOS = 120;

/** Días que se bloquea la autoaprobación después de quitarle el acceso a otro usuario con el permiso (VU-P8). */
export const DIAS_DE_BLOQUEO_DE_AUTOAPROBACION = 30;
