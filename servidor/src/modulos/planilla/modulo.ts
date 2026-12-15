import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { configuracionDePlanilla } from './configuracion.js';
import { rutasDeCifrasDeLaLey } from './composicion/cifras.js';
import { rutasDeConceptos } from './composicion/conceptos.js';
import { rutasDeDatosPatronalesDeLaEmpresa } from './composicion/datos-patronales.js';
import { rutasDeAsuetosDeEmpresa } from './composicion/asuetos-de-empresa.js';
import { rutasDeDescuentosComponidas } from './composicion/descuentos.js';
import { rutasDeFiestasLocales } from './composicion/fiestas-locales.js';
import { rutasDeLaImpresionDePlanillas } from './composicion/impresion.js';
import { rutasDeLasPlanillas } from './composicion/planillas.js';
import { rutasDePagosComponidas } from './composicion/pagos.js';
import { rutasDePuestos } from './composicion/puestos.js';
import { rutasDeAccesosAGrupos, rutasDeGruposDePago } from './composicion/grupos-de-pago.js';
import { rutasDeSaldosIniciales } from './composicion/saldos-iniciales.js';
import { rutasDeTrabajadores } from './composicion/trabajadores.js';
import { ALCANCE_DE_GRUPOS } from './infraestructura/persistencia/alcance-de-grupos.js';
// generador: importaciones

/**
 * Sueldos, jornales, IGSS y prestaciones de los trabajadores de la empresa. Ver `docs/modulos/diseno-planilla.md`.
 * `usaTablasDe` suma `cultivos` y `ganaderia` cuando esos módulos existan (PL-11 y PL-GA).
 */
export const moduloPlanilla: DefinicionModulo = {
  clave: 'planilla',
  nombre: 'Planilla',
  descripcion: 'Sueldos, jornales, IGSS y prestaciones de los trabajadores de la empresa',
  dependeDe: ['terceros'],
  usaTablasDe: ['bancos'],
  permisos: [
    { clave: 'planilla.parametros.ver', descripcion: 'Ver las cifras de la ley que usa la planilla' },
    {
      clave: 'planilla.parametros.gestionar',
      descripcion: 'Cargar las cifras de la ley (tasas, salarios mínimos, escala de suspensión y asuetos) (Soporte)',
      soloSuperacceso: true,
    },
    {
      clave: 'planilla.datos-patronales.ver',
      descripcion: 'Ver los datos patronales (IGSS, INTECAP, libro de salarios)',
    },
    { clave: 'planilla.datos-patronales.editar', descripcion: 'Cambiar los datos patronales' },
    { clave: 'planilla.conceptos.ver', descripcion: 'Ver los conceptos de la planilla' },
    { clave: 'planilla.conceptos.crear', descripcion: 'Crear conceptos de la planilla' },
    { clave: 'planilla.conceptos.editar', descripcion: 'Editar, inactivar y reactivar conceptos de la planilla' },
    { clave: 'planilla.conceptos.eliminar', descripcion: 'Eliminar conceptos de la planilla' },
    { clave: 'planilla.conceptos.importar', descripcion: 'Importar conceptos de la planilla desde Excel' },
    { clave: 'planilla.conceptos.exportar', descripcion: 'Exportar conceptos de la planilla a Excel' },
    {
      clave: 'planilla.conceptos.ajustar-afectaciones',
      descripcion: 'Ajustar a mano lo que afecta un concepto (IGSS, ISR, prestaciones), con su motivo',
    },
    { clave: 'planilla.fiestas-locales.ver', descripcion: 'Ver fiestas locales' },
    { clave: 'planilla.fiestas-locales.crear', descripcion: 'Registrar fiestas locales' },
    { clave: 'planilla.fiestas-locales.editar', descripcion: 'Editar, inactivar y reactivar fiestas locales' },
    { clave: 'planilla.fiestas-locales.eliminar', descripcion: 'Eliminar fiestas locales' },
    { clave: 'planilla.fiestas-locales.importar', descripcion: 'Importar fiestas locales desde Excel' },
    { clave: 'planilla.fiestas-locales.exportar', descripcion: 'Exportar fiestas locales a Excel' },
    { clave: 'planilla.asuetos-de-empresa.ver', descripcion: 'Ver los asuetos que concede la empresa' },
    { clave: 'planilla.asuetos-de-empresa.crear', descripcion: 'Registrar asuetos de la empresa' },
    {
      clave: 'planilla.asuetos-de-empresa.editar',
      descripcion: 'Editar, inactivar y reactivar asuetos de la empresa',
    },
    { clave: 'planilla.asuetos-de-empresa.eliminar', descripcion: 'Eliminar asuetos de la empresa' },
    { clave: 'planilla.asuetos-de-empresa.importar', descripcion: 'Importar asuetos de la empresa desde Excel' },
    { clave: 'planilla.asuetos-de-empresa.exportar', descripcion: 'Exportar asuetos de la empresa a Excel' },
    {
      clave: 'planilla.montos.ver',
      descripcion: 'Ver y escribir salarios, valores y demás montos de la planilla (sin él salen en blanco)',
    },
    { clave: 'planilla.puestos.ver', descripcion: 'Ver los puestos' },
    { clave: 'planilla.puestos.crear', descripcion: 'Registrar puestos' },
    { clave: 'planilla.puestos.editar', descripcion: 'Editar, inactivar y reactivar puestos' },
    { clave: 'planilla.puestos.eliminar', descripcion: 'Eliminar puestos que ninguna condición usa' },
    {
      clave: 'planilla.puestos.aplicar',
      descripcion: 'Aplicar un puesto a las condiciones que lo usan (cambia salarios; también pide ver montos)',
    },
    { clave: 'planilla.puestos.importar', descripcion: 'Importar puestos desde Excel (también pide ver montos)' },
    { clave: 'planilla.puestos.exportar', descripcion: 'Exportar puestos a Excel (también pide ver montos)' },
    { clave: 'planilla.grupos-de-pago.ver', descripcion: 'Ver grupos de pago' },
    { clave: 'planilla.grupos-de-pago.crear', descripcion: 'Registrar grupos de pago' },
    { clave: 'planilla.grupos-de-pago.editar', descripcion: 'Editar, inactivar y reactivar grupos de pago' },
    { clave: 'planilla.grupos-de-pago.eliminar', descripcion: 'Eliminar grupos de pago sin trabajadores' },
    { clave: 'planilla.grupos-de-pago.ver-todos', descripcion: 'Ver todos los grupos de pago, sin que se los asignen' },
    { clave: 'planilla.grupos-de-pago.asignar', descripcion: 'Asignar grupos de pago a los usuarios' },
    { clave: 'planilla.trabajadores.ver', descripcion: 'Ver los trabajadores, sus relaciones y condiciones' },
    { clave: 'planilla.trabajadores.crear', descripcion: 'Dar de alta trabajadores (también el alta rápida)' },
    {
      clave: 'planilla.trabajadores.editar',
      descripcion: 'Editar trabajadores, terminar y reingresar relaciones y cambiar condiciones',
    },
    { clave: 'planilla.trabajadores.eliminar', descripcion: 'Eliminar trabajadores sin recibos' },
    { clave: 'planilla.trabajadores.importar', descripcion: 'Importar trabajadores desde Excel' },
    { clave: 'planilla.trabajadores.exportar', descripcion: 'Exportar trabajadores a Excel' },
    {
      clave: 'planilla.trabajadores.cuenta-bancaria',
      descripcion: 'Ver y cambiar la cuenta bancaria completa de los trabajadores',
    },
    { clave: 'planilla.planillas.ver', descripcion: 'Ver las planillas de los grupos de pago' },
    { clave: 'planilla.planillas.crear', descripcion: 'Crear planillas (borradores) de un período' },
    {
      clave: 'planilla.planillas.calcular',
      descripcion: 'Registrar las novedades de una planilla en borrador, calcularla y devolverla a borrador',
    },
    {
      clave: 'planilla.planillas.ajustar-linea',
      descripcion: 'Cambiar el monto de una línea de un recibo calculado, con su motivo',
    },
    { clave: 'planilla.planillas.aprobar', descripcion: 'Aprobar planillas calculadas' },
    {
      clave: 'planilla.planillas.anular',
      descripcion: 'Descartar planillas en borrador o calculadas y anular las aprobadas',
    },
    { clave: 'planilla.novedades.ver', descripcion: 'Ver las novedades (ausencias, días, horas, unidades y montos)' },
    {
      clave: 'planilla.novedades.crear',
      descripcion: 'Registrar novedades (también desde el celular del campo) y anular las que ninguna planilla usa',
    },
    { clave: 'planilla.pagos.ver', descripcion: 'Ver los pagos de planilla y los retiros de efectivo' },
    {
      clave: 'planilla.pagos.pagar',
      descripcion:
        'Pagar planillas (transferencia, cheque o efectivo), abrir y liquidar retiros, marcar entregas y pedir el archivo de la banca',
    },
    { clave: 'planilla.pagos.anular', descripcion: 'Anular pagos de planilla y retiros de efectivo' },
    { clave: 'planilla.grupos-de-pago.importar', descripcion: 'Importar grupos de pago desde Excel' },
    { clave: 'planilla.grupos-de-pago.exportar', descripcion: 'Exportar grupos de pago a Excel' },
    {
      clave: 'planilla.reportes.ver',
      descripcion: 'Ver los reportes de la planilla (también pide ver montos)',
    },
    {
      clave: 'planilla.reportes.exportar',
      descripcion: 'Exportar los reportes de la planilla a Excel (también pide ver montos)',
    },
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
      descripcion: 'Ver y registrar los embargos judiciales (juzgado, expediente, beneficiario y alimentos)',
    },
    {
      clave: 'planilla.anticipos.pagar',
      descripcion: 'Registrar y pagar anticipos de salario por Bancos o en efectivo (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.ver',
      descripcion: 'Ver los saldos iniciales de planilla (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.crear',
      descripcion: 'Cargar saldos iniciales de planilla con la carga abierta (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.editar',
      descripcion: 'Corregir saldos iniciales de planilla con la carga abierta (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.eliminar',
      descripcion: 'Eliminar saldos iniciales de planilla con la carga abierta (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.importar',
      descripcion: 'Importar saldos iniciales de planilla desde Excel (también pide ver montos)',
    },
    {
      clave: 'planilla.saldos-iniciales.exportar',
      descripcion: 'Exportar saldos iniciales de planilla a Excel (también pide ver montos)',
    },
    // generador: permisos
  ],
  recursosConAlcance: [
    {
      clave: 'planilla.grupos-de-pago',
      descripcion: 'Grupos de pago',
      permisoVerTodos: 'planilla.grupos-de-pago.ver-todos',
      permisoAsignar: 'planilla.grupos-de-pago.asignar',
      alcance: ALCANCE_DE_GRUPOS,
    },
  ],
  recursosSensibles: [
    { recurso: 'planilla.puestos', permisoParaVer: 'planilla.montos.ver' },
    { recurso: 'planilla.condiciones', permisoParaVer: 'planilla.montos.ver' },
    // El rastro del trabajador lleva las condiciones con salario y valores; la cuenta ya va enmascarada.
    { recurso: 'planilla.trabajadores', permisoParaVer: 'planilla.montos.ver' },
    // Las planillas llevan totales y las novedades de monto, su importe.
    { recurso: 'planilla.planillas', permisoParaVer: 'planilla.montos.ver' },
    { recurso: 'planilla.novedades', permisoParaVer: 'planilla.montos.ver' },
    { recurso: 'planilla.pagos', permisoParaVer: 'planilla.montos.ver' },
    { recurso: 'planilla.retiros', permisoParaVer: 'planilla.montos.ver' },
    // Un embargo revela litigios de la persona: su rastro solo lo ve quien ve embargos (P-14).
    { recurso: 'planilla.descuentos', permisoParaVer: 'planilla.embargos.ver' },
    // Todo el saldo inicial es dinero acumulado.
    { recurso: 'planilla.saldos-iniciales', permisoParaVer: 'planilla.montos.ver' },
  ],
  configuracion: configuracionDePlanilla,
  rutas: rutasDelModulo([
    rutasDeCifrasDeLaLey(),
    rutasDeDatosPatronalesDeLaEmpresa(),
    rutasDeConceptos(),
    rutasDeFiestasLocales(),
    rutasDeAsuetosDeEmpresa(),
    rutasDePuestos(),
    rutasDeGruposDePago(),
    rutasDeAccesosAGrupos(),
    ...rutasDeTrabajadores(),
    rutasDeSaldosIniciales(),
    rutasDeLasPlanillas(),
    rutasDePagosComponidas(),
    rutasDeLaImpresionDePlanillas(),
    rutasDeDescuentosComponidas(),
    // generador: rutas
  ]),
};
