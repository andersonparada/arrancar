import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ProductoSanitarioDto, SolicitudDeProductoSanitario } from '../aplicacion/dto/producto-sanitario.dto.js';
import { columnasDeProductosSanitarios } from '../http/productos-sanitarios.columnas.js';
import { esquemaProductoSanitario } from '../http/productos-sanitarios.esquemas-http.js';
import { ActualizarProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/actualizar-producto-sanitario.js';
import { CrearProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/crear-producto-sanitario.js';
import { EliminarProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/eliminar-producto-sanitario.js';
import { ListarProductosSanitarios } from '../aplicacion/casos-uso/productos-sanitarios/listar-productos-sanitarios.js';
import { ObtenerProductoSanitario } from '../aplicacion/casos-uso/productos-sanitarios/obtener-producto-sanitario.js';
import { ProductosSanitariosControlador } from '../http/productos-sanitarios.controlador.js';
import { rutasProductosSanitarios } from '../http/productos-sanitarios.rutas.js';
import { ArticulosDeInventariosDrizzle } from '../infraestructura/persistencia/articulos-de-inventarios.drizzle.js';
import { ConsultasProductosSanitariosDrizzle } from '../infraestructura/persistencia/consultas-productos-sanitarios.drizzle.js';
import { RepositorioProductosSanitariosDrizzle } from '../infraestructura/persistencia/repositorio-productos-sanitarios.drizzle.js';

const dependenciasDeProductosSanitarios = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioProductosSanitariosDrizzle(),
  consultas: new ConsultasProductosSanitariosDrizzle(),
  articulos: new ArticulosDeInventariosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeProductosSanitarios>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarProductosSanitarios(dependencias),
  obtener: new ObtenerProductoSanitario(dependencias),
  crear: new CrearProductoSanitario(dependencias),
  actualizar: new ActualizarProductoSanitario(dependencias),
  eliminar: new EliminarProductoSanitario(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeProductosSanitarios(casos: ReturnType<typeof casosDeUso>, dependencias: Dependencias) {
  return crearIntercambio<ProductoSanitarioDto, SolicitudDeProductoSanitario>({
    nombre: 'Productos sanitarios',
    columnas: columnasDeProductosSanitarios(opcionesDe(dependencias.articulos, 'nombre', 'codigo')),
    validar: validadorDeZod(esquemaProductoSanitario),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los productos sanitarios: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeProductosSanitarios() {
  const dependencias = dependenciasDeProductosSanitarios();
  const casos = casosDeUso(dependencias);
  return rutasProductosSanitarios(
    new ProductosSanitariosControlador(casos),
    intercambioDeProductosSanitarios(casos, dependencias),
  );
}
