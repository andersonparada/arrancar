import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { ConceptoDeCajaDto, SolicitudDeConceptoDeCaja } from '../aplicacion/dto/concepto-de-caja.dto.js';
import { columnasDeConceptosDeCaja } from '../http/conceptos-de-caja.columnas.js';
import { esquemaConceptoDeCaja } from '../http/conceptos-de-caja.esquemas-http.js';
import { ActualizarConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/actualizar-concepto-de-caja.js';
import { CrearConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/crear-concepto-de-caja.js';
import { EliminarConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/eliminar-concepto-de-caja.js';
import { ListarConceptosDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/listar-conceptos-de-caja.js';
import { ObtenerConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/obtener-concepto-de-caja.js';
import { ConceptosDeCajaControlador } from '../http/conceptos-de-caja.controlador.js';
import { rutasConceptosDeCaja } from '../http/conceptos-de-caja.rutas.js';
import { ConsultasConceptosDeCajaDrizzle } from '../infraestructura/persistencia/consultas-conceptos-de-caja.drizzle.js';
import { RepositorioConceptosDeCajaDrizzle } from '../infraestructura/persistencia/repositorio-conceptos-de-caja.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeConceptosDeCaja = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioConceptosDeCajaDrizzle(),
  consultas: new ConsultasConceptosDeCajaDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeConceptosDeCaja>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarConceptosDeCaja(dependencias),
  obtener: new ObtenerConceptoDeCaja(dependencias),
  crear: new CrearConceptoDeCaja(dependencias),
  actualizar: new ActualizarConceptoDeCaja(dependencias),
  eliminar: new EliminarConceptoDeCaja(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeConceptosDeCaja(casos: ReturnType<typeof casosDeUso>, _dependencias: Dependencias) {
  return crearIntercambio<ConceptoDeCajaDto, SolicitudDeConceptoDeCaja>({
    nombre: 'Conceptos de caja',
    columnas: columnasDeConceptosDeCaja(),
    validar: validadorDeZod(esquemaConceptoDeCaja),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los conceptos de caja: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeConceptosDeCaja() {
  const dependencias = dependenciasDeConceptosDeCaja();
  const casos = casosDeUso(dependencias);
  return rutasConceptosDeCaja(new ConceptosDeCajaControlador(casos), intercambioDeConceptosDeCaja(casos, dependencias));
}
