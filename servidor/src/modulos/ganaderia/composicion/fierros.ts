import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { FierroDto, SolicitudDeFierro } from '../aplicacion/dto/fierro.dto.js';
import { columnasDeFierros } from '../http/fierros.columnas.js';
import { esquemaFierro } from '../http/fierros.esquemas-http.js';
import {
  AbrirArchivoDeFierro,
  QuitarArchivoDeFierro,
  SubirArchivoDeFierro,
} from '../aplicacion/casos-uso/fierros/archivos-del-fierro.js';
import { ActualizarFierro } from '../aplicacion/casos-uso/fierros/actualizar-fierro.js';
import { CrearFierro } from '../aplicacion/casos-uso/fierros/crear-fierro.js';
import { EliminarFierro } from '../aplicacion/casos-uso/fierros/eliminar-fierro.js';
import { ListarFierros } from '../aplicacion/casos-uso/fierros/listar-fierros.js';
import { ObtenerFierro } from '../aplicacion/casos-uso/fierros/obtener-fierro.js';
import { FierrosControlador } from '../http/fierros.controlador.js';
import { rutasFierros } from '../http/fierros.rutas.js';
import { ConsultasFierrosDrizzle } from '../infraestructura/persistencia/consultas-fierros.drizzle.js';
import { RepositorioFierrosDrizzle } from '../infraestructura/persistencia/repositorio-fierros.drizzle.js';

const dependenciasDeFierros = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  reloj: dependenciasCompartidas().reloj,
  documentos: dependenciasCompartidas().documentos,
  repositorio: new RepositorioFierrosDrizzle(),
  consultas: new ConsultasFierrosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeFierros>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarFierros(dependencias),
  obtener: new ObtenerFierro(dependencias),
  crear: new CrearFierro(dependencias),
  actualizar: new ActualizarFierro(dependencias),
  eliminar: new EliminarFierro(dependencias),
  subirArchivo: new SubirArchivoDeFierro(dependencias),
  abrirArchivo: new AbrirArchivoDeFierro(dependencias),
  quitarArchivo: new QuitarArchivoDeFierro(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeFierros(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<FierroDto, SolicitudDeFierro>({
    nombre: 'Fierros',
    columnas: columnasDeFierros(),
    validar: validadorDeZod(esquemaFierro),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los fierros: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeFierros() {
  const dependencias = dependenciasDeFierros();
  const casos = casosDeUso(dependencias);
  return rutasFierros(new FierrosControlador(casos), intercambioDeFierros(casos, dependencias));
}
