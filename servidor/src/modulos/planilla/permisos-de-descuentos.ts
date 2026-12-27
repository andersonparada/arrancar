import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos de los descuentos programados, los embargos y los anticipos (PL-8, `diseno-planilla.md` §31). */
export const permisosDeDescuentos: DefinicionPermiso[] = [
  { clave: 'planilla.descuentos.ver', descripcion: 'Ver los descuentos programados (anticipos, préstamos y cuotas)' },
  { clave: 'planilla.descuentos.crear', descripcion: 'Registrar descuentos programados (también pide ver montos)' },
  {
    clave: 'planilla.descuentos.editar',
    descripcion:
      'Corregir y terminar descuentos programados que ninguna planilla aprobada aplicó (también pide ver montos)',
  },
  {
    clave: 'planilla.descuentos.anular',
    descripcion: 'Anular descuentos programados que ninguna planilla aprobada aplicó',
  },
  {
    clave: 'planilla.descuentos.importar',
    descripcion: 'Importar descuentos programados desde Excel (también pide ver montos y ver embargos)',
  },
  {
    clave: 'planilla.descuentos.exportar',
    descripcion: 'Exportar descuentos programados a Excel (también pide ver montos y ver embargos)',
  },
  {
    clave: 'planilla.embargos.ver',
    reservado: true,
    descripcion: 'Ver y registrar los embargos judiciales (juzgado, expediente, beneficiario y alimentos)',
  },
  {
    clave: 'planilla.embargos.autorizar',
    descripcion:
      'Autorizar o rechazar lo que otra persona pide sobre un embargo (también pide ver embargos y ver montos)',
  },
  {
    clave: 'planilla.retenciones.ver',
    descripcion:
      'Ver lo retenido para terceros que está por entregar (sin ver montos no salen cifras y sin ver embargos, los embargos)',
  },
  {
    clave: 'planilla.retenciones.pagar',
    descripcion:
      'Pagar a terceros lo retenido y anotar su comprobante (también pide ver montos y, en embargos, ver embargos)',
  },
  {
    clave: 'planilla.retenciones.anular',
    descripcion: 'Anular un pago de lo retenido (en embargos, además ver embargos)',
  },
  {
    clave: 'planilla.retenciones.solicitar_liberacion',
    descripcion:
      'Pedir que se devuelva al trabajador lo retenido de un embargo levantado (también pide ver embargos y ver montos)',
  },
  {
    clave: 'planilla.anticipos.pagar',
    descripcion:
      'Registrar y pagar anticipos de salario por transferencia, cheque o en efectivo (también pide ver montos)',
  },
  {
    clave: 'planilla.anticipos.abonar',
    descripcion:
      'Registrar y anular los abonos con que el trabajador devuelve un anticipo o una deuda con el patrono (también pide ver montos)',
  },
  {
    clave: 'planilla.descuentos.reintegrar',
    descripcion:
      'Registrar y anular los reintegros de lo que se le descontó de más a un trabajador (también pide ver montos)',
  },
  {
    clave: 'planilla.descuentos.pagar_reintegros',
    descripcion:
      'Pagar los reintegros a los trabajadores: por Bancos o, sin Bancos, en efectivo lo del embargo de quien ya no trabaja (también pide ver montos)',
  },
  {
    clave: 'planilla.anticipos.condonar',
    descripcion:
      'Terminar un anticipo o una deuda con el patrono que todavía tiene saldo (condonarlo; también pide ver montos y editar descuentos)',
  },
];
