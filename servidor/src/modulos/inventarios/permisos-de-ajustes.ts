/** Los permisos de los ajustes de faltantes y sobrantes. */
export const permisosDeAjustes = [
  { clave: 'inventarios.ajustes.ver', descripcion: 'Ver los ajustes de faltantes y sobrantes y sus soportes' },
  {
    clave: 'inventarios.ajustes.crear',
    descripcion:
      'Registrar ajustes de faltantes y sobrantes, y anotar y subir sus soportes mientras esperan aprobación',
  },
  {
    clave: 'inventarios.ajustes.aprobar',
    descripcion:
      'Aprobar o rechazar los ajustes de faltantes y sobrantes (aprobar mueve el inventario), corregir su soporte e ' +
      'indicar que no se factura',
  },
  {
    clave: 'inventarios.ajustes.aprobar-perdidas-propias',
    descripcion:
      'Aprobar la pérdida de producción que la misma persona anotó, corregir su soporte e indicar que no se factura ' +
      '(excepción que pide motivo y queda en la auditoría)',
    requiereModulo: 'produccion',
  },
  { clave: 'inventarios.ajustes.anular', descripcion: 'Anular ajustes de faltantes y sobrantes ya aprobados' },
  { clave: 'inventarios.ajustes.facturar', descripcion: 'Anotar la factura de los faltantes que la requieren' },
];
