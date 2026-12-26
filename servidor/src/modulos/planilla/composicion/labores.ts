import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import { InactivarForma, ReactivarForma } from '../aplicacion/casos-uso/labores/cambiar-estado-de-forma.js';
import { InactivarLabor, ReactivarLabor } from '../aplicacion/casos-uso/labores/cambiar-estado-de-labor.js';
import { ListarLabores, ObtenerLabor } from '../aplicacion/casos-uso/labores/consultar-labores.js';
import { CrearForma } from '../aplicacion/casos-uso/labores/crear-forma.js';
import { CrearLabor } from '../aplicacion/casos-uso/labores/crear-labor.js';
import { EditarForma } from '../aplicacion/casos-uso/labores/editar-forma.js';
import { EditarLabor } from '../aplicacion/casos-uso/labores/editar-labor.js';
import { EliminarForma } from '../aplicacion/casos-uso/labores/eliminar-forma.js';
import { EliminarLabor } from '../aplicacion/casos-uso/labores/eliminar-labor.js';
import { AgregarPrecioDeLabor } from '../aplicacion/casos-uso/precios-de-labor/agregar-precio.js';
import { AnularPrecioDeLabor } from '../aplicacion/casos-uso/precios-de-labor/anular-precio.js';
import { ListarPreciosQueNoAlcanzan } from '../aplicacion/casos-uso/precios-de-labor/listar-precios-que-no-alcanzan.js';
import { ListarPreciosDeLabor } from '../aplicacion/casos-uso/precios-de-labor/listar-precios.js';
import type { DependenciasDePrecios } from '../aplicacion/casos-uso/precios-de-labor/dependencias-de-precios.js';
import { CompletarPendientesDePrecio } from '../aplicacion/casos-uso/precios-de-labor/completar-pendientes.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { ConsultasDeJornadasDrizzle } from '../infraestructura/persistencia/consultas-de-jornadas.drizzle.js';
import { PendientesDePrecioDrizzle } from '../infraestructura/persistencia/pendientes-de-precio.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { VerEnlacesDeLabores } from '../aplicacion/casos-uso/labores/ver-enlaces-de-labores.js';
import { TraerLaboresDeCultivos } from '../aplicacion/casos-uso/labores/traer-labores-de-cultivos.js';
import { MinimosDeLaLey } from '../aplicacion/minimos-de-labores.js';
import { FormasDeLaborControlador } from '../http/formas-de-labor.controlador.js';
import { LaboresControlador } from '../http/labores.controlador.js';
import { rutasLabores } from '../http/labores.rutas.js';
import { PreciosDeLaborControlador } from '../http/precios-de-labor.controlador.js';
import { ConsultasDeLaboresDrizzle } from '../infraestructura/persistencia/consultas-de-labores.drizzle.js';
import * as lecturas from '../infraestructura/persistencia/lecturas-de-labores.drizzle.js';
import { LaboresEnCultivosPorMediador } from '../infraestructura/labores-en-cultivos-por-mediador.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { RepositorioDeLaboresDrizzle } from '../infraestructura/persistencia/repositorio-de-labores.drizzle.js';
import { RepositorioDePreciosDeLaborDrizzle } from '../infraestructura/persistencia/repositorio-de-precios-de-labor.drizzle.js';
import { lectorDeCifras } from './cifras.js';
import { recalculoDeEstimados } from './costo-estimado.js';

const deOtrosModulos = () => ({
  modulos: new ModulosActivosDeLaCuentaEnRegistro(),
  cultivos: new LaboresEnCultivosPorMediador(),
});

function dependenciasDeLabores(): DependenciasDePrecios {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    ...deOtrosModulos(),
    labores: new RepositorioDeLaboresDrizzle(),
    consultas: new ConsultasDeLaboresDrizzle(),
    precios: new RepositorioDePreciosDeLaborDrizzle(),
    uso: new lecturas.UsoDeLaboresDrizzle(),
    conceptos: new lecturas.ConceptosDeFormasDrizzle(),
    localidades: new lecturas.LocalidadesDeLaboresDrizzle(),
    sembrar: new SembrarConceptosDeLey(new RepositorioConceptosDrizzle()),
    minimos: new MinimosDeLaLey(lectorDeCifras, new RepositorioDeDatosPatronalesDrizzle()),
    pendientes: new CompletarPendientesDePrecio({
      pendientes: new PendientesDePrecioDrizzle(),
      consultas: new ConsultasDeDiasDrizzle(),
      precios: new RepositorioDePreciosDeLaborDrizzle(),
      novedades: new RepositorioDeNovedadesDrizzle(),
      jornadas: new ConsultasDeJornadasDrizzle(),
      estimados: recalculoDeEstimados(),
    }),
  };
}

const casosDeLabores = (dependencias: DependenciasDePrecios) => ({
  listar: new ListarLabores(dependencias),
  obtener: new ObtenerLabor(dependencias),
  crear: new CrearLabor(dependencias),
  editar: new EditarLabor(dependencias),
  inactivar: new InactivarLabor(dependencias),
  reactivar: new ReactivarLabor(dependencias),
  eliminar: new EliminarLabor(dependencias),
  traerDeCultivos: new TraerLaboresDeCultivos({ ...dependencias, cultivos: new LaboresEnCultivosPorMediador() }),
  enlaces: new VerEnlacesDeLabores(dependencias),
});

const casosDeFormas = (dependencias: DependenciasDePrecios) => ({
  crear: new CrearForma(dependencias),
  editar: new EditarForma(dependencias),
  inactivar: new InactivarForma(dependencias),
  reactivar: new ReactivarForma(dependencias),
  eliminar: new EliminarForma(dependencias),
});

const casosDePrecios = (dependencias: DependenciasDePrecios) => ({
  listar: new ListarPreciosDeLabor(dependencias),
  queNoAlcanzan: new ListarPreciosQueNoAlcanzan(dependencias),
  agregar: new AgregarPrecioDeLabor(dependencias),
  anular: new AnularPrecioDeLabor(dependencias),
});

/** Raíz de composición de las labores, sus formas de pago y sus precios. */
export function rutasDeLabores() {
  const dependencias = dependenciasDeLabores();
  return rutasLabores({
    labores: new LaboresControlador(casosDeLabores(dependencias)),
    formas: new FormasDeLaborControlador(casosDeFormas(dependencias)),
    precios: new PreciosDeLaborControlador(casosDePrecios(dependencias)),
  });
}
