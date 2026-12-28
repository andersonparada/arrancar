import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { intercambioPorEspecies } from './intercambio-por-especies.js';
import type { RazaDto, SolicitudDeRaza } from '../aplicacion/dto/raza.dto.js';
import { columnasDeRazas } from '../http/razas.columnas.js';
import { esquemaRaza } from '../http/razas.esquemas-http.js';
import { ActualizarRaza } from '../aplicacion/casos-uso/razas/actualizar-raza.js';
import { CrearRaza } from '../aplicacion/casos-uso/razas/crear-raza.js';
import { EliminarRaza } from '../aplicacion/casos-uso/razas/eliminar-raza.js';
import { ListarRazas } from '../aplicacion/casos-uso/razas/listar-razas.js';
import { ObtenerRaza } from '../aplicacion/casos-uso/razas/obtener-raza.js';
import { SembrarRazas } from '../aplicacion/casos-uso/razas/sembrar-razas.js';
import { RazasControlador } from '../http/razas.controlador.js';
import { rutasRazas } from '../http/razas.rutas.js';
import { ConsultasRazasDrizzle } from '../infraestructura/persistencia/consultas-razas.drizzle.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { RepositorioRazasDrizzle } from '../infraestructura/persistencia/repositorio-razas.drizzle.js';

const dependenciasDeRazas = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioRazasDrizzle(),
  consultas: new ConsultasRazasDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
});

/** Da las razas sugeridas antes de leerlas; la usan también las listas para elegir y el Excel de animales. */
export const sembradorDeRazas = () =>
  new SembrarRazas(new RepositorioRazasDrizzle(), new ConfiguracionDeGanaderiaEnConfiguracion());

type Dependencias = ReturnType<typeof dependenciasDeRazas>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarRazas(dependencias),
  obtener: new ObtenerRaza(dependencias),
  crear: new CrearRaza(dependencias),
  actualizar: new ActualizarRaza(dependencias),
  eliminar: new EliminarRaza(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeRazas(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return intercambioPorEspecies((especies) =>
    crearIntercambio<RazaDto, SolicitudDeRaza>({
      nombre: 'Razas',
      columnas: columnasDeRazas(especies),
      validar: validadorDeZod(esquemaRaza),
      listar: (operador) => casos.listar.ejecutar(operador),
      crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
    }),
  );
}

/** Raíz de composición de las razas: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeRazas() {
  const dependencias = dependenciasDeRazas();
  const casos = casosDeUso(dependencias);
  return rutasRazas(new RazasControlador(casos), intercambioDeRazas(casos, dependencias));
}
