import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

const P = 'cuentas-por-cobrar';

const PERMISOS_DE_DOCUMENTOS: DefinicionPermiso[] = [
  { clave: `${P}.documentos.ver`, descripcion: 'Ver los documentos por cobrar y su saldo' },
  {
    clave: `${P}.documentos.editar`,
    descripcion: 'Cambiar el vencimiento y la contraseña del cliente de un documento',
  },
  {
    clave: `${P}.documentos.ingresar-sin-auxiliar`,
    descripcion: 'Pasar a la cartera lo que estaba en «Clientes sin auxiliar»',
  },
  {
    clave: `${P}.condiciones-de-credito.editar`,
    descripcion: 'Cambiar los días de crédito y el límite de crédito de un cliente en la empresa',
  },
];

const PERMISOS_DE_COBROS: DefinicionPermiso[] = [
  { clave: `${P}.cobros.ver`, descripcion: 'Ver los cobros y sus recibos' },
  { clave: `${P}.cobros.crear`, descripcion: 'Registrar cobros a clientes' },
  { clave: `${P}.cobros.anular`, descripcion: 'Anular cobros' },
  { clave: `${P}.cobros.rechazar`, descripcion: 'Registrar el rechazo de un cheque cobrado' },
  { clave: `${P}.cobros.aplicar`, descripcion: 'Aplicar el saldo a favor de un cliente a sus cargos' },
  { clave: `${P}.cobros.aplicar-a-apertura`, descripcion: 'Registrar cobros a la cuenta de apertura' },
  {
    clave: `${P}.cobros.directo`,
    descripcion:
      'Registrar cobros directos, sin caja ni banco. Si le da este permiso a otra persona, por ejemplo a su contador externo, usted ya no podrá autorizarse solo',
  },
  {
    clave: `${P}.cobros.depositar-efectivo`,
    requiereModulo: 'bancos',
    descripcion: 'Depositar el efectivo cobrado directo en una cuenta de Bancos',
  },
  {
    clave: `${P}.cobros.anular-deposito-de-efectivo`,
    requiereModulo: 'bancos',
    descripcion: 'Anular un depósito de efectivo (los recibos vuelven a pendientes)',
  },
  { clave: `${P}.cobros.cruzar-clases`, descripcion: 'Cruzar un saldo entre recibos de control y documentos fiscales' },
  { clave: `${P}.devoluciones.crear`, descripcion: 'Devolver saldos a favor a los clientes' },
  { clave: `${P}.devoluciones.anular`, descripcion: 'Anular devoluciones de saldos a favor' },
  { clave: `${P}.ajustes.crear`, descripcion: 'Ajustar saldos de clientes por diferencias menores' },
  { clave: `${P}.ajustes.anular`, descripcion: 'Anular ajustes de saldo' },
  { clave: `${P}.castigos.ver`, descripcion: 'Ver los castigos de cartera' },
  { clave: `${P}.castigos.crear`, descripcion: 'Castigar saldos incobrables' },
  { clave: `${P}.castigos.anular`, descripcion: 'Anular castigos' },
  { clave: `${P}.castigos.recuperar`, descripcion: 'Registrar recuperaciones de saldos castigados' },
];

/** El dinero cobrado sin caja: lo que sale, cuánto se contó y por qué no cuadró (CXC-DG-C). */
const PERMISOS_DEL_DINERO_GUARDADO: DefinicionPermiso[] = [
  { clave: `${P}.salidas-de-valores.ver`, descripcion: 'Ver las salidas del dinero guardado' },
  { clave: `${P}.salidas-de-valores.crear`, descripcion: 'Dar salida al dinero guardado' },
  { clave: `${P}.salidas-de-valores.anular`, descripcion: 'Anular salidas del dinero guardado' },
  { clave: `${P}.conteos-de-valores.ver`, descripcion: 'Ver los conteos del dinero guardado' },
  { clave: `${P}.conteos-de-valores.crear`, descripcion: 'Contar el dinero guardado' },
  {
    clave: `${P}.ajustes-de-conteo.crear`,
    descripcion:
      'Ajustar las diferencias de un conteo. Dé también el permiso de ver los conteos: sin él, no podrá abrir el que debe ajustar',
  },
  { clave: `${P}.ajustes-de-conteo.anular`, descripcion: 'Anular ajustes de un conteo' },
];

const PERMISOS_DE_SALDOS_INICIALES: DefinicionPermiso[] = [
  { clave: `${P}.saldos-iniciales.ver`, descripcion: 'Ver los saldos iniciales de clientes' },
  { clave: `${P}.saldos-iniciales.crear`, descripcion: 'Registrar saldos iniciales de clientes' },
  { clave: `${P}.saldos-iniciales.editar`, descripcion: 'Corregir saldos iniciales de clientes' },
  { clave: `${P}.saldos-iniciales.eliminar`, descripcion: 'Eliminar saldos iniciales de clientes' },
  { clave: `${P}.saldos-iniciales.importar`, descripcion: 'Importar saldos iniciales de clientes desde Excel' },
  { clave: `${P}.saldos-iniciales.exportar`, descripcion: 'Exportar saldos iniciales de clientes a Excel' },
  {
    clave: `${P}.reportes-de-cartera.ver`,
    descripcion: 'Ver los reportes de cartera (antigüedad, saldos, estados de cuenta)',
  },
  { clave: `${P}.reportes-de-cartera.exportar`, descripcion: 'Exportar los reportes de cartera' },
];

/** El interés por mora (VCJ-15): encenderlo, pactar, cobrar con documento y perdonar, cada uno aparte. */
const PERMISOS_DE_INTERESES: DefinicionPermiso[] = [
  { clave: `${P}.intereses.ver`, descripcion: 'Ver los intereses por mora y los pactos' },
  { clave: `${P}.intereses.activar`, descripcion: 'Encender o apagar el interés por mora en la empresa' },
  { clave: `${P}.intereses.documentar`, descripcion: 'Cobrar intereses por mora con su documento' },
  { clave: `${P}.intereses.condonar`, descripcion: 'Perdonar intereses por mora' },
  { clave: `${P}.intereses.exportar`, descripcion: 'Exportar los intereses por mora sin documentar' },
  { clave: `${P}.pactos-de-interes.crear`, descripcion: 'Registrar pactos de interés por mora con clientes' },
  { clave: `${P}.pactos-de-interes.editar`, descripcion: 'Terminar pactos de interés por mora' },
];

/** Permisos de la cartera de clientes, declarados con sus tablas (VYC-E2, §11.1 de cartera y §24). */
export const PERMISOS_DE_CARTERA: DefinicionPermiso[] = [
  ...PERMISOS_DE_DOCUMENTOS,
  ...PERMISOS_DE_COBROS,
  ...PERMISOS_DEL_DINERO_GUARDADO,
  ...PERMISOS_DE_SALDOS_INICIALES,
  ...PERMISOS_DE_INTERESES,
];
