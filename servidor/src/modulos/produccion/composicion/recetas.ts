import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { CambiarFormaDeReceta } from '../aplicacion/casos-uso/recetas/cambiar-forma-de-receta.js';
import { FilasDeRecetas, type FilaDeReceta } from '../aplicacion/casos-uso/recetas/filas-para-exportar.js';
import { columnasDeRecetas } from '../http/recetas.columnas.js';
import { PoliticaDeProduccionEnConfiguracion } from '../infraestructura/politica-en-configuracion.js';
import { z } from 'zod';
import { CambiarEstadoDeReceta } from '../aplicacion/casos-uso/recetas/cambiar-estado-de-receta.js';
import { ListarRecetas, ObtenerReceta } from '../aplicacion/casos-uso/recetas/consultar-recetas.js';
import { ConsultarPreparados } from '../aplicacion/casos-uso/recetas/consultar-preparados.js';
import { ConsultasDePreparadosDrizzle } from '../infraestructura/persistencia/consultas-de-preparados.drizzle.js';
import { CrearReceta } from '../aplicacion/casos-uso/recetas/crear-receta.js';
import type { DependenciasDeRecetas } from '../aplicacion/casos-uso/recetas/dependencias-de-recetas.js';
import { EliminarReceta } from '../aplicacion/casos-uso/recetas/eliminar-receta.js';
import { GuardarBorrador } from '../aplicacion/casos-uso/recetas/guardar-borrador.js';
import { PublicarVersion } from '../aplicacion/casos-uso/recetas/publicar-version.js';
import { RecetasControlador } from '../http/recetas.controlador.js';
import { rutasRecetas } from '../http/recetas.rutas.js';
import { InventarioEnMediador } from '../infraestructura/inventario-en-mediador.js';
import { ConsultasDeRecetasDrizzle } from '../infraestructura/persistencia/consultas-de-recetas.drizzle.js';
import { RepositorioDeRecetasDrizzle } from '../infraestructura/persistencia/repositorio-de-recetas.drizzle.js';
import { VentasEnRegistro } from '../infraestructura/ventas-en-registro.js';

function dependenciasDeRecetas(): DependenciasDeRecetas {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    repositorio: new RepositorioDeRecetasDrizzle(),
    consultas: new ConsultasDeRecetasDrizzle(),
    inventario: new InventarioEnMediador(),
    ventas: new VentasEnRegistro(),
  };
}

/** Solo exporta (importar llega en PRO-1d). */
const intercambioDeRecetas = (filas: FilasDeRecetas) =>
  crearIntercambio<Partial<FilaDeReceta>, never>({
    nombre: 'Recetas',
    columnas: columnasDeRecetas(),
    validar: validadorDeZod(z.never()),
    listar: (operador) => filas.ejecutar(operador),
    crear: async () => undefined,
    soloExportar: true,
  });

/** Raíz de composición de las recetas. */
export function rutasDeRecetas() {
  const dependencias = dependenciasDeRecetas();
  return rutasRecetas(
    new RecetasControlador({
      listar: new ListarRecetas(dependencias),
      obtener: new ObtenerReceta({ ...dependencias, politica: new PoliticaDeProduccionEnConfiguracion() }),
      preparados: new ConsultarPreparados({ ...dependencias, preparados: new ConsultasDePreparadosDrizzle() }),
      crear: new CrearReceta(dependencias),
      guardarBorrador: new GuardarBorrador(dependencias),
      publicar: new PublicarVersion(dependencias),
      cambiarEstado: new CambiarEstadoDeReceta(dependencias),
      eliminar: new EliminarReceta(dependencias),
      cambiarForma: new CambiarFormaDeReceta(dependencias),
    }),
    intercambioDeRecetas(new FilasDeRecetas(dependencias)),
  );
}
