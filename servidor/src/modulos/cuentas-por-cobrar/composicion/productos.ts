import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ProductoDto, SolicitudDeProducto } from '../aplicacion/dto/producto.dto.js';
import { columnasDeProductos } from '../http/productos.columnas.js';
import { esquemaProducto } from '../http/productos.esquemas-http.js';
import { ActualizarProducto } from '../aplicacion/casos-uso/productos/actualizar-producto.js';
import { CambiarDescargaPorReceta } from '../aplicacion/casos-uso/productos/cambiar-descarga-por-receta.js';
import { CrearProducto } from '../aplicacion/casos-uso/productos/crear-producto.js';
import { EliminarProducto } from '../aplicacion/casos-uso/productos/eliminar-producto.js';
import { ListarProductos } from '../aplicacion/casos-uso/productos/listar-productos.js';
import { PreciosDeArticulos } from '../aplicacion/casos-uso/productos/precios-de-articulos.js';
import { ObtenerProducto } from '../aplicacion/casos-uso/productos/obtener-producto.js';
import { VenderSinControlDeExistencia } from '../aplicacion/casos-uso/productos/vender-sin-control.js';
import { VincularArticulo } from '../aplicacion/casos-uso/productos/vincular-articulo.js';
import { RecetasAlMomentoEnMediador } from '../infraestructura/produccion-en-mediador.js';
import { ModulosDeLaVentaEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { ControlDeExistenciasDrizzle } from '../infraestructura/persistencia/control-de-existencias.drizzle.js';
import { ProductosControlador } from '../http/productos.controlador.js';
import { rutasProductos } from '../http/productos.rutas.js';
import { ConsultasProductosDrizzle } from '../infraestructura/persistencia/consultas-productos.drizzle.js';
import {
  ArticulosParaProductosDrizzle,
  ConceptosParaProductosDrizzle,
} from '../infraestructura/persistencia/opciones-de-excel-de-productos.drizzle.js';
import { ReferenciasDeProductoDrizzle } from '../infraestructura/persistencia/referencias-de-producto.drizzle.js';
import { RepositorioProductosDrizzle } from '../infraestructura/persistencia/repositorio-productos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeProductos = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioProductosDrizzle(),
  consultas: new ConsultasProductosDrizzle(),
  referencias: new ReferenciasDeProductoDrizzle(),
  modulos: new ModulosDeLaVentaEnRegistro(),
  permisosDeUsuario,
  recetasAlMomento: new RecetasAlMomentoEnMediador(),
});

type Dependencias = ReturnType<typeof dependenciasDeProductos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarProductos(dependencias),
  obtener: new ObtenerProducto(dependencias),
  crear: new CrearProducto(dependencias),
  actualizar: new ActualizarProducto(dependencias),
  eliminar: new EliminarProducto(dependencias),
  venderSinControl: new VenderSinControlDeExistencia({ ...dependencias, control: new ControlDeExistenciasDrizzle() }),
  vincular: new VincularArticulo({ ...dependencias, control: new ControlDeExistenciasDrizzle() }),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeProductos(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<ProductoDto, SolicitudDeProducto>({
    nombre: 'Productos',
    columnas: columnasDeProductos({
      articuloId: opcionesDe(new ArticulosParaProductosDrizzle(), 'nombre', 'codigo'),
      conceptoDeIngresoId: opcionesDe(new ConceptosParaProductosDrizzle(), 'nombre'),
    }),
    validar: validadorDeZod(esquemaProducto),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Lo que Producción le pide a Ventas al cambiar una receta de forma. */
function atenderCambiosDeReceta(dependencias: Dependencias): void {
  const cambiar = new CambiarDescargaPorReceta(dependencias);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.cambiar_descarga_de_producto', (datos, operador) =>
    cambiar.ejecutar(operador, datos),
  );
}

/** Con lo que Producción reparte el costo de lo que da varios productos. */
function atenderPreguntaDePrecios(dependencias: Dependencias): void {
  const precios = new PreciosDeArticulos(dependencias);
  mediador.atender('cuentas-por-cobrar', 'cuentas-por-cobrar.precios_de_articulos', (datos, operador) =>
    precios.ejecutar(operador, datos),
  );
}

/** Raíz de composición de los productos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeProductos() {
  const dependencias = dependenciasDeProductos();
  const casos = casosDeUso(dependencias);
  atenderCambiosDeReceta(dependencias);
  atenderPreguntaDePrecios(dependencias);
  const controlador = new ProductosControlador(casos, dependencias.recetasAlMomento);
  return rutasProductos(controlador, intercambioDeProductos(casos, dependencias));
}
