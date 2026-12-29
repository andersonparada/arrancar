import { conEtiquetas } from '../core/modulos-sistema/etiquetas-de-configuracion.js';
import { ETIQUETAS_DE_PARCELAS } from './etiquetas-de-configuracion.js';
import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { rutasDeParcelas } from './composicion/parcelas.js';
import { rutasDeReportesDeParcelas } from './composicion/reportes.js';
import { rutasDeTiposDeParcela } from './composicion/tipos-de-parcela.js';
import { configuracionDeParcelas } from './configuracion.js';
import { permisosDeSoporte } from './permisos-de-soporte.js';
// generador: importaciones

/** Las fincas y sus parcelas: superficie, uso y tenencia Ver `docs/modulos/parcelas.md`. */
export const moduloParcelas: DefinicionModulo = {
  clave: 'parcelas',
  nombre: 'Parcelas',
  descripcion: 'Las fincas y sus parcelas: superficie, uso y tenencia',
  dependeDe: ['terceros'],
  // Solo por las llaves del artículo y la unidad del contrato: Parcelas funciona igual con Inventarios apagado.
  usaTablasDe: ['inventarios'],
  permisosDeSoporte,
  permisos: [
    { clave: 'parcelas.tipos-de-parcela.ver', descripcion: 'Ver tipos de parcela' },
    { clave: 'parcelas.tipos-de-parcela.crear', descripcion: 'Registrar tipos de parcela' },
    { clave: 'parcelas.tipos-de-parcela.editar', descripcion: 'Editar, inactivar y reactivar tipos de parcela' },
    {
      clave: 'parcelas.tipos-de-parcela.eliminar',
      descripcion: 'Eliminar tipos de parcela sin parcelas',
    },
    { clave: 'parcelas.tipos-de-parcela.importar', descripcion: 'Importar tipos de parcela desde Excel' },
    { clave: 'parcelas.tipos-de-parcela.exportar', descripcion: 'Exportar tipos de parcela a Excel' },
    { clave: 'parcelas.parcelas.ver', descripcion: 'Ver parcelas, su árbol y su ficha' },
    { clave: 'parcelas.parcelas.crear', descripcion: 'Registrar parcelas' },
    { clave: 'parcelas.parcelas.editar', descripcion: 'Editar, inactivar y reactivar parcelas y ligar sus inmuebles' },
    { clave: 'parcelas.parcelas.eliminar', descripcion: 'Eliminar parcelas sin subparcelas ni mediciones' },
    { clave: 'parcelas.parcelas.importar', descripcion: 'Importar parcelas desde Excel (y bajar la plantilla)' },
    { clave: 'parcelas.parcelas.exportar', descripcion: 'Exportar parcelas a Excel' },
    { clave: 'parcelas.mediciones.crear', descripcion: 'Registrar mediciones de la superficie de una parcela' },
    { clave: 'parcelas.mediciones.anular', descripcion: 'Anular mediciones de una parcela' },
    { clave: 'parcelas.dibujos.crear', descripcion: 'Dibujar la forma de una parcela (caminando o desde coordenadas)' },
    { clave: 'parcelas.dibujos.anular', descripcion: 'Anular dibujos de una parcela' },
    { clave: 'parcelas.usos.crear', descripcion: 'Abrir y cerrar períodos de uso de una parcela' },
    { clave: 'parcelas.usos.eliminar', descripcion: 'Eliminar períodos de uso cargados por error' },
    { clave: 'parcelas.usos.importar', descripcion: 'Importar usos históricos desde Excel (y bajar la plantilla)' },
    { clave: 'parcelas.contratos.ver', descripcion: 'Ver contratos de tenencia (con sus montos de renta)' },
    { clave: 'parcelas.contratos.crear', descripcion: 'Registrar contratos de tenencia' },
    { clave: 'parcelas.contratos.editar', descripcion: 'Editar las condiciones de contratos de tenencia vigentes' },
    { clave: 'parcelas.contratos.terminar', descripcion: 'Terminar contratos de tenencia' },
    { clave: 'parcelas.contratos.anular', descripcion: 'Anular contratos de tenencia registrados por error' },
    { clave: 'parcelas.contratos.eliminar', descripcion: 'Eliminar contratos de tenencia vigentes cargados por error' },
    {
      clave: 'parcelas.contratos.importar',
      descripcion: 'Importar contratos de tenencia desde Excel (y bajar la plantilla)',
    },
    { clave: 'parcelas.contratos.exportar', descripcion: 'Exportar contratos de tenencia a Excel' },
    { clave: 'parcelas.rentas.ver', descripcion: 'Ver las cuotas de renta de los contratos y su calendario' },
    { clave: 'parcelas.rentas.marcar', descripcion: 'Marcar, desmarcar y omitir cuotas de renta' },
    { clave: 'parcelas.reportes.ver', descripcion: 'Ver los reportes de Parcelas' },
    { clave: 'parcelas.reportes.exportar', descripcion: 'Exportar los reportes de Parcelas a Excel' },
    // generador: permisos
  ],
  configuracion: conEtiquetas(configuracionDeParcelas, ETIQUETAS_DE_PARCELAS),
  rutas: rutasDelModulo([
    rutasDeTiposDeParcela(),
    rutasDeParcelas(),
    rutasDeReportesDeParcelas(),
    // generador: rutas
  ]),
};
