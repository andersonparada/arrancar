import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_CONTABILIDAD } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeCuentas } from './composicion/cuentas.js';
import { rutasDeEjercicios } from './composicion/ejercicios.js';
import { rutasDeEnlaces } from './composicion/enlaces.js';
import { respuestaDeEstadoDeLaFecha } from './composicion/estado-de-la-fecha.js';
import { respuestaDeConceptosConOtraCuenta } from './composicion/conceptos-con-otra-cuenta.js';
import { respuestaDeVentasSinFactura } from './composicion/ventas-sin-factura.js';
import { respuestaDeFechaDeInicio } from './composicion/fecha-de-inicio.js';
import { respuestaDeLlavesPropias } from './composicion/llaves-de-enlace.js';
import { respuestaDePoliticaDeInventarios } from './composicion/politica-de-inventarios.js';
import { respuestaDeConceptosQuePidenTercero } from './composicion/conceptos-que-piden-tercero.js';
import { respuestaDelGastoDeProduccion } from './composicion/gasto-de-produccion.js';
import { respuestaDeRolesConEnlace } from './composicion/roles-con-enlace.js';
import { rutasDeEstados } from './composicion/estados.js';
import { rutasDeExportacion } from './composicion/exportacion.js';
import { rutasDeHechos } from './composicion/hechos.js';
import { rutasDeImpresiones } from './composicion/impresiones.js';
import { rutasDeInicio } from './composicion/inicio.js';
import { rutasDeMarcos } from './composicion/marcos.js';
import { rutasDePartidas } from './composicion/partidas.js';
import { rutasDePeriodos } from './composicion/periodos.js';
import { rutasDeReportes } from './composicion/reportes.js';
import { configuracionDeContabilidad } from './configuracion.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
// generador: importaciones

/**
 * Nomenclatura, partidas, períodos y libros contables por empresa. Ver `docs/modulos/contabilidad.md` y
 * `docs/modulos/diseno-contabilidad.md`. Escucha a los demás módulos; ninguno depende de él.
 */
export const moduloContabilidad: DefinicionModulo = {
  clave: 'contabilidad',
  nombre: 'Contabilidad',
  descripcion: 'Nomenclatura, partidas, períodos y libros contables por empresa',
  dependeDe: ['terceros'],
  // Solo para los disparadores que impiden deshacer lo que recogió la apertura: reabrir un mes de depreciación (CT-ORI)
  // y anular una baja, una venta, una puesta en uso o un alta entregada por otro módulo (CT-ORI-c).
  usaTablasDe: ['activos-fijos', 'libro-de-compras'],
  avisoAlDesactivar:
    'Mientras esté apagada no habrá partidas ni veto, y los libros dejarán de estar al día: el Código Tributario ' +
    '(art. 94 num. 4) multa si las operaciones no se asientan en libros habilitados dentro de los 2 meses ' +
    'siguientes. Al reactivarla se contabiliza lo pendiente. Si la cuenta usa Bancos y anula un cheque de un mes ya ' +
    'cerrado y sin conciliar mientras está apagada, ese mes quedará distinto entre Bancos y Contabilidad: concilie ' +
    'en Bancos los meses cerrados antes de apagarla.',
  permisosDeSoporte,
  // La auditoría del cierre de los meses guarda saldos por cuenta: solo la ve quien ve los reportes.
  recursosSensibles: [{ recurso: 'contabilidad.periodos', permisoParaVer: 'contabilidad.reportes.ver' }],
  permisos: [
    { clave: 'contabilidad.inicio.ver', descripcion: 'Ver el inicio de la contabilidad (fecha, máscara y firmantes)' },
    {
      clave: 'contabilidad.inicio.editar',
      descripcion: 'Iniciar la contabilidad y cambiar su fecha, máscara de códigos y firmantes',
    },
    {
      clave: 'contabilidad.inicio.importar',
      descripcion: 'Importar la partida de apertura desde Excel (y bajar su plantilla)',
    },
    { clave: 'contabilidad.inicio.exportar', descripcion: 'Exportar la partida de apertura a Excel' },
    { clave: 'contabilidad.cuentas.ver', descripcion: 'Ver la nomenclatura (cuentas contables)' },
    { clave: 'contabilidad.cuentas.crear', descripcion: 'Registrar cuentas contables' },
    { clave: 'contabilidad.cuentas.editar', descripcion: 'Editar, inactivar y reactivar cuentas contables' },
    { clave: 'contabilidad.cuentas.eliminar', descripcion: 'Eliminar cuentas contables que no se usan' },
    { clave: 'contabilidad.cuentas.importar', descripcion: 'Importar la nomenclatura desde Excel' },
    { clave: 'contabilidad.cuentas.exportar', descripcion: 'Exportar la nomenclatura a Excel' },
    { clave: 'contabilidad.enlaces.ver', descripcion: 'Ver los enlaces contables (qué cuenta cumple cada rol)' },
    {
      clave: 'contabilidad.enlaces.editar',
      descripcion: 'Enlazar los roles del sistema a cuentas contables, cambiar o quitar un enlace',
    },
    { clave: 'contabilidad.enlaces.importar', descripcion: 'Importar los enlaces contables desde Excel' },
    { clave: 'contabilidad.enlaces.exportar', descripcion: 'Exportar los enlaces contables a Excel' },
    { clave: 'contabilidad.partidas.ver', descripcion: 'Ver las partidas contables y su respaldo' },
    {
      clave: 'contabilidad.partidas.crear',
      descripcion:
        'Escribir partidas manuales en borrador, cambiarlas, eliminarlas, enviarlas a aprobar y adjuntar su respaldo',
    },
    { clave: 'contabilidad.partidas.contabilizar', descripcion: 'Contabilizar partidas manuales (darles número)' },
    { clave: 'contabilidad.partidas.aprobar', descripcion: 'Aprobar o devolver las partidas enviadas a aprobar' },
    {
      clave: 'contabilidad.partidas.aprobar-propias',
      descripcion: 'Aprobar las partidas que la misma persona envió (excepción que se audita)',
    },
    { clave: 'contabilidad.partidas.anular', descripcion: 'Anular partidas contabilizadas de un período abierto' },
    { clave: 'contabilidad.partidas.reversar', descripcion: 'Reversar partidas contabilizadas con otra partida' },
    {
      clave: 'contabilidad.partidas.en-cuentas-de-control',
      descripcion: 'Mover a mano cuentas de control (las que cuadra un auxiliar)',
    },
    {
      clave: 'contabilidad.hechos.ver',
      descripcion: 'Ver la bandeja de hechos contables (lo que se contabilizó y lo que falló)',
    },
    {
      clave: 'contabilidad.hechos.reprocesar',
      descripcion:
        'Reprocesar los hechos que no se pudieron contabilizar y regenerar las partidas automáticas de un mes',
    },
    {
      clave: 'contabilidad.hechos.resolver',
      descripcion: 'Marcar resuelto, con motivo, un hecho pendiente que el contador atendió a mano',
    },
    {
      clave: 'contabilidad.periodos.ver',
      descripcion: 'Ver los períodos contables (abiertos, cerrados y definitivos)',
    },
    {
      clave: 'contabilidad.periodos.cerrar',
      descripcion: 'Revisar y cerrar los meses de la contabilidad',
    },
    {
      clave: 'contabilidad.periodos.reabrir',
      descripcion: 'Reabrir el último mes cerrado de la contabilidad, con su motivo',
    },
    // Cierre anual (CA): no se reparten solos a quien cierra o reabre meses, y soporte no los ejerce (§3.6).
    {
      clave: 'contabilidad.ejercicios.cerrar',
      descripcion: 'Revisar y cerrar el año de la contabilidad',
    },
    {
      clave: 'contabilidad.ejercicios.reabrir',
      descripcion: 'Reabrir el año cerrado de la contabilidad, con su motivo',
    },
    {
      clave: 'contabilidad.reportes.ver',
      descripcion:
        'Ver los reportes contables: Diario, Mayor, Balance de comprobación, auxiliar por tercero, hechos sin partida, partidas por origen, cuadraturas, estados financieros y Libro de Inventarios',
    },
    {
      clave: 'contabilidad.reportes.exportar',
      descripcion:
        'Exportar a Excel el balance de saldos, el balance general, el estado de resultados, el Diario y el Mayor',
    },
    {
      clave: 'contabilidad.impresiones.ver',
      descripcion:
        'Ver las impresiones de los libros contables y sus folios, sacar copias y abrir sus PDF, anexos y constancias',
    },
    {
      clave: 'contabilidad.impresiones.imprimir',
      descripcion:
        'Imprimir los libros contables en definitivo con folios (los meses quedan definitivos) y registrar la habilitación de folios',
    },
    {
      clave: 'contabilidad.impresiones.anular',
      descripcion: 'Anular una impresión de un libro contable por hoja dañada, con su constancia',
    },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeContabilidad, ETIQUETAS_DE_CONTABILIDAD),
  rutas: rutasDelModulo([
    rutasDeInicio(),
    rutasDeMarcos(),
    rutasDeCuentas(),
    rutasDeEnlaces(),
    rutasDePartidas(),
    rutasDeHechos(),
    rutasDePeriodos(),
    rutasDeEjercicios(),
    rutasDeReportes(),
    rutasDeEstados(),
    rutasDeExportacion(),
    rutasDeImpresiones(),
    respuestaDeEstadoDeLaFecha(),
    respuestaDeVentasSinFactura(),
    respuestaDeConceptosConOtraCuenta(),
    respuestaDeRolesConEnlace(),
    respuestaDeConceptosQuePidenTercero(),
    respuestaDelGastoDeProduccion(),
    respuestaDeFechaDeInicio(),
    respuestaDePoliticaDeInventarios(),
    respuestaDeLlavesPropias(),
    // generador: rutas
  ]),
};
