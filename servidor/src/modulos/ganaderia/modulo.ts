import type { DefinicionModulo } from '../core/modulos-sistema/definicion-modulo.js';
import { rutasDelModulo } from '../core/modulos-sistema/rutas-del-modulo.js';
import { configuracionDeGanaderia } from './configuracion.js';
import { rutasDeFierros } from './composicion/fierros.js';
import { rutasDeRazas } from './composicion/razas.js';
import { rutasDeProductosSanitarios } from './composicion/productos-sanitarios.js';
import { rutasDeEstablecimientos } from './composicion/establecimientos.js';
import { rutasDeCatalogosDeGanaderia } from './composicion/catalogos.js';
import { rutasDeAnimales } from './composicion/animales.js';
import { rutasDePotreros } from './composicion/potreros.js';
import { rutasDeLotes } from './composicion/lotes.js';
import { rutasDeTraslados } from './composicion/traslados.js';
import { rutasDeJornadas } from './composicion/jornadas.js';
import { rutasDePesajes, rutasDePesajesDeLote } from './composicion/pesajes.js';
import { rutasDeReproduccion } from './composicion/reproduccion.js';
import { rutasDeSanidad } from './composicion/sanidad.js';
import { rutasDeLeche } from './composicion/leche.js';
import { rutasDeCierre } from './composicion/cierre.js';
import { escucharALosLibros } from './composicion/escuchas-de-los-libros.js';
import { rutasDeBajas, rutasDeCompras, rutasDeVentas } from './composicion/salidas.js';
import { rutasDeSuministros } from './composicion/suministros.js';
// generador: importaciones

/** Hato, sanidad, reproducción y leche de ganado bovino y búfalos. Ver `docs/modulos/ganaderia.md` y `docs/modulos/diseno-ganaderia.md`. */
export const moduloGanaderia: DefinicionModulo = {
  clave: 'ganaderia',
  nombre: 'Ganadería',
  descripcion: 'Hato, sanidad, reproducción y leche de ganado bovino y búfalos',
  dependeDe: ['parcelas'],
  usaTablasDe: ['libro-de-compras', 'inventarios'],
  permisos: [
    { clave: 'ganaderia.fierros.ver', descripcion: 'Ver fierros' },
    { clave: 'ganaderia.fierros.crear', descripcion: 'Registrar fierros' },
    { clave: 'ganaderia.fierros.editar', descripcion: 'Editar, inactivar y reactivar fierros' },
    { clave: 'ganaderia.fierros.eliminar', descripcion: 'Eliminar fierros sin uso' },
    { clave: 'ganaderia.fierros.importar', descripcion: 'Importar fierros desde Excel' },
    { clave: 'ganaderia.fierros.exportar', descripcion: 'Exportar fierros a Excel' },
    { clave: 'ganaderia.razas.ver', descripcion: 'Ver razas' },
    { clave: 'ganaderia.razas.crear', descripcion: 'Registrar razas' },
    { clave: 'ganaderia.razas.editar', descripcion: 'Editar, inactivar y reactivar razas' },
    { clave: 'ganaderia.razas.eliminar', descripcion: 'Eliminar razas sin uso' },
    { clave: 'ganaderia.razas.importar', descripcion: 'Importar razas desde Excel' },
    { clave: 'ganaderia.razas.exportar', descripcion: 'Exportar razas a Excel' },
    { clave: 'ganaderia.productos-sanitarios.ver', descripcion: 'Ver productos sanitarios' },
    { clave: 'ganaderia.productos-sanitarios.crear', descripcion: 'Registrar productos sanitarios' },
    {
      clave: 'ganaderia.productos-sanitarios.editar',
      descripcion: 'Editar, inactivar y reactivar productos sanitarios',
    },
    { clave: 'ganaderia.productos-sanitarios.eliminar', descripcion: 'Eliminar productos sanitarios sin uso' },
    { clave: 'ganaderia.productos-sanitarios.importar', descripcion: 'Importar productos sanitarios desde Excel' },
    { clave: 'ganaderia.productos-sanitarios.exportar', descripcion: 'Exportar productos sanitarios a Excel' },
    { clave: 'ganaderia.establecimientos.ver', descripcion: 'Ver establecimientos' },
    { clave: 'ganaderia.establecimientos.crear', descripcion: 'Registrar establecimientos' },
    { clave: 'ganaderia.establecimientos.editar', descripcion: 'Editar establecimientos' },
    { clave: 'ganaderia.establecimientos.eliminar', descripcion: 'Eliminar establecimientos' },
    { clave: 'ganaderia.establecimientos.exportar', descripcion: 'Exportar establecimientos a Excel' },
    { clave: 'ganaderia.animales.ver', descripcion: 'Ver animales' },
    {
      clave: 'ganaderia.animales.crear',
      descripcion: 'Dar de alta animales (inventario inicial, otras altas y ganado ajeno)',
    },
    {
      clave: 'ganaderia.animales.editar',
      descripcion: 'Editar animales, cambiar su arete o DIIO, ponerles fierro, reclasificarlos y cambiar su propiedad',
    },
    { clave: 'ganaderia.animales.eliminar', descripcion: 'Eliminar animales registrados por error' },
    { clave: 'ganaderia.animales.importar', descripcion: 'Importar el inventario inicial de animales desde Excel' },
    { clave: 'ganaderia.animales.exportar', descripcion: 'Exportar animales a Excel' },
    { clave: 'ganaderia.potreros.ver', descripcion: 'Ver potreros y su carga animal' },
    { clave: 'ganaderia.potreros.editar', descripcion: 'Editar los datos ganaderos de los potreros' },
    { clave: 'ganaderia.potreros.exportar', descripcion: 'Exportar potreros a Excel' },
    { clave: 'ganaderia.lotes.ver', descripcion: 'Ver lotes' },
    { clave: 'ganaderia.lotes.crear', descripcion: 'Registrar lotes' },
    {
      clave: 'ganaderia.lotes.editar',
      descripcion: 'Editar lotes, cerrarlos, reabrirlos y agregar o sacar animales',
    },
    { clave: 'ganaderia.lotes.eliminar', descripcion: 'Eliminar lotes' },
    { clave: 'ganaderia.lotes.importar', descripcion: 'Importar lotes desde Excel' },
    { clave: 'ganaderia.lotes.exportar', descripcion: 'Exportar lotes a Excel' },
    { clave: 'ganaderia.traslados.ver', descripcion: 'Ver traslados de animales' },
    {
      clave: 'ganaderia.traslados.crear',
      descripcion: 'Trasladar animales o lotes, dentro de la finca o entre fincas',
    },
    { clave: 'ganaderia.traslados.anular', descripcion: 'Anular traslados de animales' },
    { clave: 'ganaderia.jornadas.ver', descripcion: 'Ver jornadas de captura en serie' },
    { clave: 'ganaderia.jornadas.crear', descripcion: 'Abrir jornadas de captura en serie' },
    { clave: 'ganaderia.jornadas.editar', descripcion: 'Cerrar jornadas de captura en serie' },
    {
      clave: 'ganaderia.jornadas.eliminar',
      descripcion: 'Eliminar jornadas (además, el permiso de eliminar de cada clase de evento que contienen)',
    },
    { clave: 'ganaderia.pesajes.ver', descripcion: 'Ver pesajes de animales y de lotes' },
    { clave: 'ganaderia.pesajes.crear', descripcion: 'Registrar pesajes de animales y de lotes, sueltos o en serie' },
    { clave: 'ganaderia.pesajes.editar', descripcion: 'Corregir pesajes de animales y de lotes' },
    {
      clave: 'ganaderia.pesajes.eliminar',
      descripcion: 'Eliminar pesajes de animales y de lotes capturados por error',
    },
    { clave: 'ganaderia.reproduccion.ver', descripcion: 'Ver servicios, diagnósticos, partos y lactancias' },
    {
      clave: 'ganaderia.reproduccion.crear',
      descripcion: 'Registrar servicios, diagnósticos, partos (con sus crías), secados y destetes',
    },
    {
      clave: 'ganaderia.reproduccion.eliminar',
      descripcion: 'Eliminar servicios y diagnósticos capturados por error',
    },
    { clave: 'ganaderia.reproduccion.anular', descripcion: 'Anular partos (elimina a sus crías)' },
    { clave: 'ganaderia.sanidad.ver', descripcion: 'Ver aplicaciones sanitarias, retiros y animales en retiro' },
    { clave: 'ganaderia.sanidad.crear', descripcion: 'Registrar aplicaciones sanitarias, sueltas o en serie' },
    { clave: 'ganaderia.sanidad.anular', descripcion: 'Anular aplicaciones sanitarias que descargaron inventario' },
    {
      clave: 'ganaderia.sanidad.eliminar',
      descripcion: 'Eliminar aplicaciones sanitarias que no descargaron inventario',
    },
    {
      clave: 'ganaderia.retiros.forzar',
      descripcion: 'Vender, consumir o donar animales (o recibir leche) en retiro, con motivo y auditoría',
    },
    {
      clave: 'ganaderia.leche.ver',
      descripcion: 'Ver ordeños, entregas de leche, controles lecheros y el balance de leche',
    },
    {
      clave: 'ganaderia.leche.crear',
      descripcion: 'Registrar ordeños con sus entregas y controles lecheros, sueltos o en serie',
    },
    { clave: 'ganaderia.leche.editar', descripcion: 'Corregir ordeños, sus entregas y controles lecheros' },
    {
      clave: 'ganaderia.leche.eliminar',
      descripcion: 'Eliminar ordeños y controles lecheros capturados por error',
    },
    { clave: 'ganaderia.periodos.ver', descripcion: 'Ver hasta qué fecha está cerrada Ganadería y su historial' },
    {
      clave: 'ganaderia.periodos.cerrar',
      descripcion: 'Cerrar Ganadería hasta una fecha (altas, bajas, partos y leche anteriores ya no cambian)',
    },
    {
      clave: 'ganaderia.periodos.reabrir',
      descripcion: 'Reabrir Ganadería moviendo la fecha de cierre hacia atrás, con motivo y auditoría',
    },
    { clave: 'ganaderia.compras.ver', descripcion: 'Ver compras de ganado, con sus precios y documentos' },
    {
      clave: 'ganaderia.compras.crear',
      descripcion: 'Registrar compras de ganado (dan de alta a los animales comprados)',
    },
    {
      clave: 'ganaderia.compras.editar',
      descripcion: 'Ligar o quitar líneas del Libro de compras y documentos de respaldo de una compra',
    },
    { clave: 'ganaderia.compras.anular', descripcion: 'Anular compras de ganado (elimina a los animales comprados)' },
    {
      clave: 'ganaderia.ventas.ver',
      descripcion: 'Ver ventas de ganado, con sus precios, y las que no tienen documento',
    },
    { clave: 'ganaderia.ventas.crear', descripcion: 'Registrar ventas de ganado (dan de baja a los animales)' },
    {
      clave: 'ganaderia.ventas.ligar',
      descripcion: 'Ligar o desligar el documento de una venta de ganado y sus documentos de respaldo',
    },
    { clave: 'ganaderia.ventas.anular', descripcion: 'Anular ventas de ganado (los animales vuelven al hato)' },
    { clave: 'ganaderia.bajas.ver', descripcion: 'Ver bajas de animales, su soporte y sus documentos de respaldo' },
    {
      clave: 'ganaderia.bajas.crear',
      descripcion:
        'Dar de baja animales (muerte, robo, extravío, consumo, donación, devolución) y agregar sus documentos',
    },
    { clave: 'ganaderia.bajas.anular', descripcion: 'Anular bajas de animales (el animal vuelve al hato)' },
    { clave: 'ganaderia.suministros.ver', descripcion: 'Ver los suministros de alimento a los lotes' },
    {
      clave: 'ganaderia.suministros.crear',
      descripcion: 'Dar alimento a un lote (descarga el artículo de la bodega)',
    },
    {
      clave: 'ganaderia.suministros.anular',
      descripcion: 'Anular suministros de alimento (devuelve el artículo a la bodega)',
    },
    // generador: permisos
  ],
  configuracion: configuracionDeGanaderia,
  rutas: rutasDelModulo([
    rutasDeFierros(),
    rutasDeRazas(),
    rutasDeProductosSanitarios(),
    rutasDeEstablecimientos(),
    rutasDeCatalogosDeGanaderia(),
    rutasDeAnimales(),
    rutasDePotreros(),
    rutasDeLotes(),
    rutasDeTraslados(),
    rutasDeJornadas(),
    rutasDePesajes(),
    rutasDePesajesDeLote(),
    rutasDeReproduccion(),
    rutasDeSanidad(),
    rutasDeLeche(),
    rutasDeCierre(),
    rutasDeBajas(),
    rutasDeCompras(),
    rutasDeVentas(),
    escucharALosLibros(),
    rutasDeSuministros(),
    // generador: rutas
  ]),
};
