import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_CULTIVOS } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeRubros } from './composicion/rubros.js';
import { rutasDeTiposDeLabor } from './composicion/tipos-de-labor.js';
import { rutasDeLaboresSugeridas } from './composicion/labores-sugeridas.js';
import { rutasDeDestinos } from './composicion/destinos.js';
import { rutasDeJornaleros } from './composicion/jornaleros.js';
import { rutasDeCultivos } from './composicion/cultivos.js';
import { rutasDeDatosDeInsumos } from './composicion/datos-de-insumos.js';
import { rutasDeProductosDeCultivo } from './composicion/productos-de-cultivo.js';
import { rutasDeVariedades } from './composicion/variedades.js';
import { rutasDeCiclos } from './composicion/ciclos.js';
import { rutasDePlantaciones } from './composicion/plantaciones.js';
import { rutasDePresupuesto } from './composicion/presupuesto.js';
import { rutasDeProduccionesEsperadas } from './composicion/producciones-esperadas.js';
import { rutasDeCatalogosDeCultivos } from './composicion/catalogos.js';
import { rutasDeLabores } from './composicion/labores.js';
import { rutasDeAplicaciones } from './composicion/aplicaciones.js';
import { rutasDeAsignaciones } from './composicion/asignaciones.js';
import { rutasDeRepartos } from './composicion/repartos.js';
import { rutasDeDivisiones } from './composicion/divisiones.js';
import { rutasDeCosechas } from './composicion/cosechas.js';
import { rutasDeCierres } from './composicion/cierres.js';
import { rutasDeProduccionDePlantaciones } from './composicion/produccion-de-plantaciones.js';
import { rutasDePerdidas } from './composicion/perdidas.js';
import { rutasDeCargosDeDepreciacion } from './composicion/cargos-de-depreciacion.js';
import { rutasDeCargaInicial } from './composicion/carga-inicial.js';
import { rutasDeLosReportesDeCultivos } from './composicion/reportes.js';
import { configuracionDeCultivos } from './configuracion.js';
// generador: importaciones

/** Siembras, ciclos, labores, cosechas y costos por cultivo Ver `docs/modulos/cultivos.md`. */
export const moduloCultivos: DefinicionModulo = {
  clave: 'cultivos',
  nombre: 'Cultivos',
  descripcion: 'Siembras, ciclos, labores, cosechas y costos por cultivo',
  dependeDe: ['parcelas', 'inventarios'],
  usaTablasDe: ['terceros', 'libro-de-compras', 'bancos', 'activos-fijos', 'cuentas-por-cobrar', 'contabilidad'],
  avisoAlDesactivar:
    'Si hay costos asignados o cargos por depreciación vigentes, sus documentos de origen no se podrán anular hasta ' +
    'volver a activar Cultivos y anular esas asignaciones o cargos.',
  permisos: [
    { clave: 'cultivos.rubros.ver', descripcion: 'Ver rubros' },
    { clave: 'cultivos.rubros.crear', descripcion: 'Registrar rubros' },
    { clave: 'cultivos.rubros.editar', descripcion: 'Editar, inactivar y reactivar rubros' },
    { clave: 'cultivos.rubros.eliminar', descripcion: 'Eliminar rubros que nadie usa' },
    { clave: 'cultivos.rubros.importar', descripcion: 'Importar rubros desde Excel' },
    { clave: 'cultivos.rubros.exportar', descripcion: 'Exportar rubros a Excel' },
    { clave: 'cultivos.tipos-de-labor.ver', descripcion: 'Ver tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.crear', descripcion: 'Registrar tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.editar', descripcion: 'Editar, inactivar y reactivar tipos de labor' },
    { clave: 'cultivos.tipos-de-labor.eliminar', descripcion: 'Eliminar tipos de labor que nadie usa' },
    { clave: 'cultivos.tipos-de-labor.importar', descripcion: 'Importar tipos de labor desde Excel' },
    { clave: 'cultivos.tipos-de-labor.exportar', descripcion: 'Exportar tipos de labor a Excel' },
    { clave: 'cultivos.jornaleros.ver', descripcion: 'Ver jornaleros' },
    { clave: 'cultivos.jornaleros.crear', descripcion: 'Registrar jornaleros' },
    { clave: 'cultivos.jornaleros.editar', descripcion: 'Editar, inactivar y reactivar jornaleros' },
    { clave: 'cultivos.jornaleros.eliminar', descripcion: 'Eliminar jornaleros que nadie usa' },
    { clave: 'cultivos.jornaleros.importar', descripcion: 'Importar jornaleros desde Excel' },
    { clave: 'cultivos.jornaleros.exportar', descripcion: 'Exportar jornaleros a Excel' },
    { clave: 'cultivos.cultivos.ver', descripcion: 'Ver cultivos' },
    { clave: 'cultivos.cultivos.crear', descripcion: 'Registrar cultivos' },
    { clave: 'cultivos.cultivos.editar', descripcion: 'Editar, inactivar y reactivar cultivos' },
    { clave: 'cultivos.cultivos.eliminar', descripcion: 'Eliminar cultivos que nadie usa' },
    { clave: 'cultivos.cultivos.importar', descripcion: 'Importar cultivos desde Excel' },
    { clave: 'cultivos.cultivos.exportar', descripcion: 'Exportar cultivos a Excel' },
    { clave: 'cultivos.datos-de-insumos.ver', descripcion: 'Ver los datos de insumos (carencia, registro y dosis)' },
    { clave: 'cultivos.datos-de-insumos.editar', descripcion: 'Registrar y corregir los datos de insumos' },
    { clave: 'cultivos.datos-de-insumos.importar', descripcion: 'Importar datos de insumos desde Excel' },
    { clave: 'cultivos.datos-de-insumos.exportar', descripcion: 'Exportar datos de insumos a Excel' },
    { clave: 'cultivos.plantaciones.ver', descripcion: 'Ver plantaciones' },
    { clave: 'cultivos.plantaciones.crear', descripcion: 'Registrar plantaciones (abre su ciclo de formación)' },
    { clave: 'cultivos.plantaciones.editar', descripcion: 'Editar los datos descriptivos de las plantaciones' },
    {
      clave: 'cultivos.plantaciones.eliminar',
      descripcion: 'Eliminar plantaciones en formación que no tienen movimientos',
    },
    { clave: 'cultivos.plantaciones.importar', descripcion: 'Importar plantaciones desde Excel' },
    { clave: 'cultivos.plantaciones.exportar', descripcion: 'Exportar plantaciones a Excel' },
    {
      clave: 'cultivos.plantaciones.iniciar-produccion',
      descripcion: 'Pasar una plantación a producción (su costo pasa a Activos fijos) y deshacerlo',
      requiereModulo: 'activos-fijos',
    },
    {
      clave: 'cultivos.plantaciones.retirar',
      descripcion: 'Retirar plantaciones (renovación, zoca, plaga)',
      requiereModulo: 'activos-fijos',
    },
    { clave: 'cultivos.ciclos.ver', descripcion: 'Ver ciclos de cultivo' },
    { clave: 'cultivos.ciclos.crear', descripcion: 'Registrar ciclos de cultivo' },
    { clave: 'cultivos.ciclos.editar', descripcion: 'Editar ciclos, registrar la siembra y llevar el presupuesto' },
    { clave: 'cultivos.ciclos.eliminar', descripcion: 'Eliminar ciclos planificados que no tienen movimientos' },
    { clave: 'cultivos.ciclos.anular', descripcion: 'Anular ciclos de cultivo' },
    { clave: 'cultivos.ciclos.importar', descripcion: 'Importar ciclos y su presupuesto desde Excel' },
    { clave: 'cultivos.ciclos.exportar', descripcion: 'Exportar ciclos y su presupuesto a Excel' },
    {
      clave: 'cultivos.ciclos.cargar-saldo-inicial',
      descripcion: 'Cargar el costo acumulado de los ciclos al corte de la carga inicial (crea costo sin documento)',
    },
    {
      clave: 'cultivos.ciclos.cerrar',
      descripcion: 'Cerrar ciclos: liquida el costo contra lo cosechado y ajusta Inventarios',
    },
    { clave: 'cultivos.ciclos.reabrir', descripcion: 'Reabrir ciclos cerrados (revierte el ajuste del cierre)' },
    {
      clave: 'cultivos.ciclos.dividir',
      descripcion: 'Dividir un ciclo anual en dos destinos y deshacer la división (mueve costo entre ciclos)',
    },
    { clave: 'cultivos.labores.ver', descripcion: 'Ver las labores de campo' },
    { clave: 'cultivos.labores.crear', descripcion: 'Registrar labores de campo con sus jornales' },
    { clave: 'cultivos.labores.anular', descripcion: 'Anular labores de campo' },
    {
      clave: 'cultivos.labores.cambiar-tarifa',
      descripcion: 'Fijar una tarifa de jornal distinta de la de la empresa al registrar una labor',
    },
    { clave: 'cultivos.aplicaciones.ver', descripcion: 'Ver las aplicaciones de insumos y su registro fitosanitario' },
    { clave: 'cultivos.aplicaciones.crear', descripcion: 'Registrar aplicaciones de insumos (salen de una bodega)' },
    {
      clave: 'cultivos.aplicaciones.anular',
      descripcion: 'Anular aplicaciones de insumos (los insumos vuelven a la bodega)',
    },
    {
      clave: 'cultivos.asignaciones.ver',
      descripcion: 'Ver la bandeja y las asignaciones de costos a ciclos y a la bolsa',
    },
    {
      clave: 'cultivos.asignaciones.crear',
      descripcion: 'Asignar a ciclos o a la bolsa costos de compras, de pagos y de la renta en especie',
    },
    { clave: 'cultivos.asignaciones.anular', descripcion: 'Anular asignaciones de costos' },
    { clave: 'cultivos.repartos.ver', descripcion: 'Ver los repartos de la bolsa común y su propuesta' },
    {
      clave: 'cultivos.repartos.crear',
      descripcion: 'Repartir la bolsa común de una localidad entre los ciclos y registrar el reparto de cierre',
    },
    { clave: 'cultivos.repartos.anular', descripcion: 'Anular repartos de la bolsa común' },
    { clave: 'cultivos.cosechas.ver', descripcion: 'Ver las cosechas que entraron a la bodega' },
    { clave: 'cultivos.cosechas.crear', descripcion: 'Registrar cosechas (entran a una bodega al costo del ciclo)' },
    {
      clave: 'cultivos.cosechas.anular',
      descripcion: 'Anular cosechas (salen de la bodega y su costo vuelve al ciclo)',
    },
    { clave: 'cultivos.perdidas.ver', descripcion: 'Ver las pérdidas del cultivo en pie' },
    {
      clave: 'cultivos.perdidas.crear',
      descripcion: 'Registrar pérdidas del cultivo en pie (dan de baja costo del ciclo) y adjuntar su primer documento',
    },
    {
      clave: 'cultivos.perdidas.anular',
      descripcion:
        'Anular pérdidas del cultivo en pie, declarar su acta después de registrarlas y reemplazar su documento',
    },
    {
      clave: 'cultivos.cargos-por-depreciacion.ver',
      descripcion: 'Ver la depreciación de activos que se carga a los ciclos y a la bolsa, y su propuesta',
    },
    {
      clave: 'cultivos.cargos-por-depreciacion.crear',
      descripcion: 'Cargar a las campañas, a los ciclos o a la bolsa la depreciación del mes de los activos',
      requiereModulo: 'activos-fijos',
    },
    { clave: 'cultivos.cargos-por-depreciacion.anular', descripcion: 'Anular cargos por depreciación' },
    { clave: 'cultivos.costos.ver', descripcion: 'Ver el dinero de los ciclos: presupuesto y costos' },
    {
      clave: 'cultivos.reportes.ver',
      descripcion: 'Ver los reportes de Cultivos (los de dinero también piden ver costos)',
    },
    {
      clave: 'cultivos.reportes.exportar',
      descripcion: 'Exportar los reportes de Cultivos a Excel (los de dinero también piden ver costos)',
    },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeCultivos, ETIQUETAS_DE_CULTIVOS),
  rutas: rutasDelModulo([
    rutasDeRubros(),
    rutasDeTiposDeLabor(),
    rutasDeLaboresSugeridas(),
    rutasDeDestinos(),
    rutasDeJornaleros(),
    rutasDeCultivos(),
    rutasDeVariedades(),
    rutasDeProductosDeCultivo(),
    rutasDeDatosDeInsumos(),
    rutasDePlantaciones(),
    rutasDeCiclos(),
    rutasDePresupuesto(),
    rutasDeProduccionesEsperadas(),
    rutasDeCatalogosDeCultivos(),
    rutasDeLabores(),
    rutasDeAplicaciones(),
    rutasDeAsignaciones(),
    rutasDeRepartos(),
    rutasDeDivisiones(),
    rutasDeCosechas(),
    rutasDeCierres(),
    rutasDeProduccionDePlantaciones(),
    rutasDePerdidas(),
    rutasDeCargosDeDepreciacion(),
    rutasDeCargaInicial(),
    rutasDeLosReportesDeCultivos(),
    // generador: rutas
  ]),
};
