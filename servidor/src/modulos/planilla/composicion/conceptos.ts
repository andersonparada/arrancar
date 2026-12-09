import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AjustarAfectaciones } from '../aplicacion/casos-uso/conceptos/ajustar-afectaciones.js';
import { CrearConcepto } from '../aplicacion/casos-uso/conceptos/crear-concepto.js';
import { EditarConcepto } from '../aplicacion/casos-uso/conceptos/editar-concepto.js';
import { EliminarConcepto } from '../aplicacion/casos-uso/conceptos/eliminar-concepto.js';
import { ListarConceptos } from '../aplicacion/casos-uso/conceptos/listar-conceptos.js';
import { ObtenerConcepto } from '../aplicacion/casos-uso/conceptos/obtener-concepto.js';
import { ProbarFormula } from '../aplicacion/casos-uso/conceptos/probar-formula.js';
import type { ConceptoDto, SolicitudDeConcepto } from '../aplicacion/dto/concepto.dto.js';
import { ConceptosControlador } from '../http/conceptos.controlador.js';
import { columnasDeConceptos } from '../http/conceptos.columnas.js';
import { esquemaConceptoEnExcel } from '../http/conceptos.esquemas-http.js';
import { rutasConceptos } from '../http/conceptos.rutas.js';
import { ConsultasConceptosDrizzle } from '../infraestructura/persistencia/consultas-conceptos.drizzle.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';

const dependenciasDeConceptos = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioConceptosDrizzle(),
  consultas: new ConsultasConceptosDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeConceptos>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarConceptos(dependencias),
  obtener: new ObtenerConcepto(dependencias),
  crear: new CrearConcepto(dependencias),
  editar: new EditarConcepto(dependencias),
  ajustarAfectaciones: new AjustarAfectaciones(dependencias),
  eliminar: new EliminarConcepto(dependencias),
  probarFormula: new ProbarFormula(),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeConceptos(casos: ReturnType<typeof casosDeUso>) {
  return crearIntercambio<ConceptoDto, Omit<SolicitudDeConcepto, 'conceptosBaseIds'>>({
    nombre: 'Conceptos',
    columnas: columnasDeConceptos(),
    validar: validadorDeZod(esquemaConceptoEnExcel),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, { ...solicitud, conceptosBaseIds: [] }),
  });
}

/** Raíz de composición de los conceptos: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeConceptos() {
  const casos = casosDeUso(dependenciasDeConceptos());
  return rutasConceptos(new ConceptosControlador(casos), intercambioDeConceptos(casos));
}
