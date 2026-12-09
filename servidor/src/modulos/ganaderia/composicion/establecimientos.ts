import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { EstablecimientoDto, SolicitudDeEstablecimiento } from '../aplicacion/dto/establecimiento.dto.js';
import { columnasDeEstablecimientos, type EstablecimientoParaExcel } from '../http/establecimientos.columnas.js';
import { esquemaEstablecimiento } from '../http/establecimientos.esquemas-http.js';
import { ActualizarEstablecimiento } from '../aplicacion/casos-uso/establecimientos/actualizar-establecimiento.js';
import { CrearEstablecimiento } from '../aplicacion/casos-uso/establecimientos/crear-establecimiento.js';
import { EliminarEstablecimiento } from '../aplicacion/casos-uso/establecimientos/eliminar-establecimiento.js';
import { ListarEstablecimientos } from '../aplicacion/casos-uso/establecimientos/listar-establecimientos.js';
import { ObtenerEstablecimiento } from '../aplicacion/casos-uso/establecimientos/obtener-establecimiento.js';
import { EstablecimientosControlador } from '../http/establecimientos.controlador.js';
import { rutasEstablecimientos } from '../http/establecimientos.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ConsultasEstablecimientosDrizzle } from '../infraestructura/persistencia/consultas-establecimientos.drizzle.js';
import { RepositorioEstablecimientosDrizzle } from '../infraestructura/persistencia/repositorio-establecimientos.drizzle.js';
import {
  LocalidadesVisiblesDrizzle,
  TercerosDeLaCuentaDrizzle,
} from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';

const dependenciasDeEstablecimientos = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  reloj: dependenciasCompartidas().reloj,
  repositorio: new RepositorioEstablecimientosDrizzle(),
  consultas: new ConsultasEstablecimientosDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  localidades: new LocalidadesVisiblesDrizzle(),
  terceros: new TercerosDeLaCuentaDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeEstablecimientos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarEstablecimientos(dependencias),
  obtener: new ObtenerEstablecimiento(dependencias),
  crear: new CrearEstablecimiento(dependencias),
  actualizar: new ActualizarEstablecimiento(dependencias),
  eliminar: new EliminarEstablecimiento(dependencias),
});

const paraExcel = (establecimiento: EstablecimientoDto): EstablecimientoParaExcel => ({
  ...establecimiento,
  especiesEnTexto: establecimiento.especies.join('; '),
});

/** Solo exporta (son pocas filas: no se importan); el Excel lleva la finca por su nombre. */
function intercambioDeEstablecimientos(casos: ReturnType<typeof casosDeUso>, dependencias: Dependencias) {
  return crearIntercambio<EstablecimientoParaExcel, SolicitudDeEstablecimiento>({
    nombre: 'Establecimientos',
    columnas: columnasDeEstablecimientos(opcionesDe(dependencias.localidades, 'nombre', 'codigo')),
    validar: validadorDeZod(esquemaEstablecimiento),
    listar: async (operador) => (await casos.listar.ejecutar(operador)).map(paraExcel),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
    soloExportar: true,
  });
}

/** Raíz de composición de los establecimientos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeEstablecimientos() {
  const dependencias = dependenciasDeEstablecimientos();
  const casos = casosDeUso(dependencias);
  return rutasEstablecimientos(
    new EstablecimientosControlador(casos),
    intercambioDeEstablecimientos(casos, dependencias),
  );
}
