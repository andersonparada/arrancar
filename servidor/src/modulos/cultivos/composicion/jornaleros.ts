import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { JornaleroDto, SolicitudDeJornalero } from '../aplicacion/dto/jornalero.dto.js';
import { columnasDeJornaleros } from '../http/jornaleros.columnas.js';
import { esquemaJornalero } from '../http/jornaleros.esquemas-http.js';
import { ActualizarJornalero } from '../aplicacion/casos-uso/jornaleros/actualizar-jornalero.js';
import { CrearJornalero } from '../aplicacion/casos-uso/jornaleros/crear-jornalero.js';
import { EliminarJornalero } from '../aplicacion/casos-uso/jornaleros/eliminar-jornalero.js';
import { ListarJornaleros } from '../aplicacion/casos-uso/jornaleros/listar-jornaleros.js';
import { ObtenerJornalero } from '../aplicacion/casos-uso/jornaleros/obtener-jornalero.js';
import { JornalerosControlador } from '../http/jornaleros.controlador.js';
import { rutasJornaleros } from '../http/jornaleros.rutas.js';
import { ConsultasJornalerosDrizzle } from '../infraestructura/persistencia/consultas-jornaleros.drizzle.js';
import { TercerosVisiblesDrizzle } from '../infraestructura/persistencia/terceros-visibles.drizzle.js';
import { RepositorioJornalerosDrizzle } from '../infraestructura/persistencia/repositorio-jornaleros.drizzle.js';

const dependenciasDeJornaleros = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioJornalerosDrizzle(),
  consultas: new ConsultasJornalerosDrizzle(),
  terceros: new TercerosVisiblesDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeJornaleros>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarJornaleros(dependencias),
  obtener: new ObtenerJornalero(dependencias),
  crear: new CrearJornalero(dependencias),
  actualizar: new ActualizarJornalero(dependencias),
  eliminar: new EliminarJornalero(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeJornaleros(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<JornaleroDto, SolicitudDeJornalero>({
    nombre: 'Jornaleros',
    columnas: columnasDeJornaleros(),
    validar: validadorDeZod(esquemaJornalero),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los jornaleros: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeJornaleros() {
  const dependencias = dependenciasDeJornaleros();
  const casos = casosDeUso(dependencias);
  return rutasJornaleros(new JornalerosControlador(casos), intercambioDeJornaleros(casos, dependencias));
}
