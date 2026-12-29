import type { DefinicionPermiso, DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';

/** «Me llegó»: mercadería de un proveedor antes de su factura. Anotarla y devolverla pide el Libro de compras. */
export const permisosDeEntradasPorFacturar: DefinicionPermiso[] = [
  { clave: 'inventarios.entradas-por-facturar.ver', descripcion: 'Ver la mercadería recibida antes de la factura' },
  {
    clave: 'inventarios.entradas-por-facturar.crear',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Anotar mercadería que llegó sin factura, con la foto de su vale',
  },
  {
    clave: 'inventarios.entradas-por-facturar.devolver',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Devolver al proveedor mercadería que todavía no facturó',
  },
  {
    clave: 'inventarios.entradas-por-facturar.ligar',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Ligar la factura a lo que llegó antes y desligarla (además pide ver costos)',
  },
  {
    clave: 'inventarios.entradas-por-facturar.dar-de-baja',
    requiereModulo: 'libro-de-compras',
    descripcion:
      'Dar de baja lo que nunca se facturará: bonificación, regalo o deuda perdonada (además pide ver costos)',
  },
];

/** La auditoría de estos documentos lleva costos: sin verlos, el registro anterior no se muestra. */
export const recursosSensiblesPorFacturar: DefinicionRecursoSensible[] = [
  { recurso: 'inventarios.entradas-por-facturar', permisoParaVer: 'inventarios.costos.ver' },
  { recurso: 'inventarios.devoluciones-por-facturar', permisoParaVer: 'inventarios.costos.ver' },
  { recurso: 'inventarios.facturas-de-entradas', permisoParaVer: 'inventarios.costos.ver' },
  { recurso: 'inventarios.bajas-por-facturar', permisoParaVer: 'inventarios.costos.ver' },
];
