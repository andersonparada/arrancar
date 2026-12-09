import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarProductosDeCultivo } from '../aplicacion/casos-uso/productos/guardar-productos-de-cultivo.js';
import { ListarProductosDeCultivo } from '../aplicacion/casos-uso/productos/listar-productos-de-cultivo.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AgregarProductoDeCultivo } from '../aplicacion/casos-uso/productos/agregar-producto-de-cultivo.js';
import { ListarTodosLosProductosDeCultivo } from '../aplicacion/casos-uso/productos/listar-todos-los-productos-de-cultivo.js';
import type { DependenciasDeProductos } from '../aplicacion/casos-uso/productos/productos-de-cultivo.js';
import type { ProductoConCultivoDto } from '../aplicacion/dto/producto-de-cultivo.dto.js';
import { columnasDeProductosDeCultivo } from '../http/productos-de-cultivo.columnas.js';
import {
  esquemaProductoConCultivo,
  type ProductoConCultivoSolicitado,
} from '../http/productos-de-cultivo.esquemas-http.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import { ConsultasDestinosDrizzle } from '../infraestructura/persistencia/consultas-destinos.drizzle.js';
import { opcionesDeArticulos } from '../infraestructura/persistencia/opciones-de-articulos.drizzle.js';
import { ProductosDeCultivoControlador } from '../http/productos-de-cultivo.controlador.js';
import { rutasProductosDeCultivo } from '../http/productos-de-cultivo.rutas.js';
import { CatalogoParaProductosDrizzle } from '../infraestructura/persistencia/catalogo-para-productos.drizzle.js';
import { ConsultasDeProductosDeCultivoDrizzle } from '../infraestructura/persistencia/consultas-de-productos-de-cultivo.drizzle.js';
import { RepositorioProductosDeCultivoDrizzle } from '../infraestructura/persistencia/repositorio-productos-de-cultivo.drizzle.js';

/** Excel de productos de todos los cultivos, una fila por producto; cada fila pasa por las mismas reglas que el formulario. */
function intercambioDeProductos(dependencias: DependenciasDeProductos, guardar: GuardarProductosDeCultivo) {
  const listarTodos = new ListarTodosLosProductosDeCultivo(dependencias);
  const agregar = new AgregarProductoDeCultivo(guardar, (operador, cultivoId) =>
    new ListarProductosDeCultivo(dependencias).ejecutar(operador, cultivoId),
  );
  return crearIntercambio<ProductoConCultivoDto, ProductoConCultivoSolicitado>({
    nombre: 'Productos de los cultivos',
    columnas: columnasDeProductosDeCultivo({
      cultivos: opcionesDe(new ConsultasCultivosDrizzle(), 'nombre'),
      articulos: opcionesDeArticulos,
      destinos: opcionesDe(new ConsultasDestinosDrizzle(), 'nombre'),
    }),
    validar: validadorDeZod(esquemaProductoConCultivo),
    listar: (operador) => listarTodos.ejecutar(operador),
    crear: (operador, solicitud) => agregar.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los productos de un cultivo. */
export function rutasDeProductosDeCultivo() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    auditoria: dependenciasCompartidas().auditoria,
    repositorio: new RepositorioProductosDeCultivoDrizzle(),
    consultas: new ConsultasDeProductosDeCultivoDrizzle(),
    catalogo: new CatalogoParaProductosDrizzle(),
  };
  const guardar = new GuardarProductosDeCultivo(dependencias);
  const casos = { listar: new ListarProductosDeCultivo(dependencias), guardar };
  return rutasProductosDeCultivo(
    new ProductosDeCultivoControlador(casos),
    intercambioDeProductos(dependencias, guardar),
  );
}
