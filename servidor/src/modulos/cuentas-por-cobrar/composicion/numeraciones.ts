import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { ActualizarNumeracion } from '../aplicacion/casos-uso/numeraciones/actualizar-numeracion.js';
import { CrearNumeracion } from '../aplicacion/casos-uso/numeraciones/crear-numeracion.js';
import { EliminarNumeracion } from '../aplicacion/casos-uso/numeraciones/eliminar-numeracion.js';
import { FijarNumeroInicial } from '../aplicacion/casos-uso/numeraciones/fijar-numero-inicial.js';
import { ListarNumeraciones } from '../aplicacion/casos-uso/numeraciones/listar-numeraciones.js';
import { ObtenerNumeracion } from '../aplicacion/casos-uso/numeraciones/obtener-numeracion.js';
import { ReemplazarNumeracion } from '../aplicacion/casos-uso/numeraciones/reemplazar-numeracion.js';
import {
  aFilaExportadaDeNumeracion,
  columnasDeNumeraciones,
  type FilaExportadaDeNumeracion,
} from '../http/numeraciones.columnas.js';
import { NumeracionesControlador } from '../http/numeraciones.controlador.js';
import { rutasNumeraciones } from '../http/numeraciones.rutas.js';
import { ConsultasNumeracionesDrizzle } from '../infraestructura/persistencia/consultas-numeraciones.drizzle.js';
import {
  AccesoACajasDrizzle,
  ReferenciasDeNumeracionDrizzle,
} from '../infraestructura/persistencia/referencias-de-cajas.drizzle.js';
import { RepositorioNumeracionesDrizzle } from '../infraestructura/persistencia/repositorio-numeraciones.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeNumeraciones = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  correlativos: dependenciasCompartidas().correlativos,
  reloj: dependenciasCompartidas().reloj,
  repositorio: new RepositorioNumeracionesDrizzle(),
  consultas: new ConsultasNumeracionesDrizzle(),
  referencias: new ReferenciasDeNumeracionDrizzle(),
  cajas: new AccesoACajasDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeNumeraciones>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarNumeraciones(dependencias),
  obtener: new ObtenerNumeracion(dependencias),
  crear: new CrearNumeracion(dependencias),
  actualizar: new ActualizarNumeracion(dependencias),
  reemplazar: new ReemplazarNumeracion(dependencias),
  fijarNumeroInicial: new FijarNumeroInicial(dependencias),
  eliminar: new EliminarNumeracion(dependencias),
});

/** Las numeraciones solo se exportan, con el próximo número de las cajas a las que quien exporta tiene acceso. */
function intercambioDeNumeraciones(listar: ListarNumeraciones) {
  return crearIntercambio<FilaExportadaDeNumeracion, never>({
    nombre: 'Numeraciones de control',
    columnas: columnasDeNumeraciones,
    validar: () => ({ errores: [] }),
    listar: async (operador) => (await listar.ejecutar(operador)).map(aFilaExportadaDeNumeracion),
    soloExportar: true,
    crear: () => {
      throw new Error('Las numeraciones de control no se importan.');
    },
  });
}

/** Raíz de composición de las numeraciones de control: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeNumeraciones() {
  const casos = casosDeUso(dependenciasDeNumeraciones());
  return rutasNumeraciones(new NumeracionesControlador(casos), intercambioDeNumeraciones(casos.listar));
}
