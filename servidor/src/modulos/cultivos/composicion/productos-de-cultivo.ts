import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { GuardarProductosDeCultivo } from '../aplicacion/casos-uso/productos/guardar-productos-de-cultivo.js';
import { ListarProductosDeCultivo } from '../aplicacion/casos-uso/productos/listar-productos-de-cultivo.js';
import { ProductosDeCultivoControlador } from '../http/productos-de-cultivo.controlador.js';
import { rutasProductosDeCultivo } from '../http/productos-de-cultivo.rutas.js';
import { CatalogoParaProductosDrizzle } from '../infraestructura/persistencia/catalogo-para-productos.drizzle.js';
import { ConsultasDeProductosDeCultivoDrizzle } from '../infraestructura/persistencia/consultas-de-productos-de-cultivo.drizzle.js';
import { RepositorioProductosDeCultivoDrizzle } from '../infraestructura/persistencia/repositorio-productos-de-cultivo.drizzle.js';

/** Raíz de composición de los productos de un cultivo. */
export function rutasDeProductosDeCultivo() {
  const dependencias = {
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    auditoria: dependenciasCompartidas().auditoria,
    repositorio: new RepositorioProductosDeCultivoDrizzle(),
    consultas: new ConsultasDeProductosDeCultivoDrizzle(),
    catalogo: new CatalogoParaProductosDrizzle(),
  };
  return rutasProductosDeCultivo(
    new ProductosDeCultivoControlador({
      listar: new ListarProductosDeCultivo(dependencias),
      guardar: new GuardarProductosDeCultivo(dependencias),
    }),
  );
}
