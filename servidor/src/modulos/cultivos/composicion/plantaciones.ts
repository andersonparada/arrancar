import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { CrearPlantacion } from '../aplicacion/casos-uso/plantaciones/crear-plantacion.js';
import { CrearPlantacionDeExcel } from '../aplicacion/casos-uso/plantaciones/crear-plantacion-de-excel.js';
import { EliminarPlantacion } from '../aplicacion/casos-uso/plantaciones/eliminar-plantacion.js';
import { EditarPlantacion } from '../aplicacion/casos-uso/plantaciones/editar-plantacion.js';
import { ListarFilasDePlantaciones } from '../aplicacion/casos-uso/plantaciones/listar-filas-de-plantaciones.js';
import { ListarPlantaciones } from '../aplicacion/casos-uso/plantaciones/listar-plantaciones.js';
import { ObtenerPlantacion } from '../aplicacion/casos-uso/plantaciones/obtener-plantacion.js';
import type { FilaDePlantacionDto, SolicitudDeFilaDePlantacion } from '../aplicacion/dto/plantacion.dto.js';
import { columnasDePlantaciones } from '../http/plantaciones.columnas.js';
import { PlantacionesControlador } from '../http/plantaciones.controlador.js';
import { esquemaFilaDePlantacion } from '../http/plantaciones.esquemas-http.js';
import { rutasPlantaciones } from '../http/plantaciones.rutas.js';
import { ConsultasCultivosDrizzle } from '../infraestructura/persistencia/consultas-cultivos.drizzle.js';
import {
  opcionesDeLocalidades,
  opcionesDeParcelas,
} from '../infraestructura/persistencia/opciones-de-referencias.drizzle.js';
import { casosDeUsoDeCiclos } from './ciclos.js';
import { dependenciasDePlantaciones, piezasDeSiembras } from './siembras.js';

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDePlantaciones(
  dependencias: ReturnType<typeof dependenciasDePlantaciones>,
  casos: { crear: CrearPlantacion; ciclos: ReturnType<typeof casosDeUsoDeCiclos> },
) {
  const filas = new ListarFilasDePlantaciones(dependencias);
  const deExcel = new CrearPlantacionDeExcel(dependencias, casos.crear, {
    editar: casos.ciclos.editar,
    consultas: casos.ciclos.dependencias.consultas,
  });
  return crearIntercambio<FilaDePlantacionDto, SolicitudDeFilaDePlantacion>({
    nombre: 'Plantaciones',
    columnas: columnasDePlantaciones({
      localidades: opcionesDeLocalidades,
      cultivos: opcionesDe(new ConsultasCultivosDrizzle(), 'nombre'),
      parcelas: opcionesDeParcelas,
    }),
    validar: validadorDeZod(esquemaFilaDePlantacion),
    listar: (operador) => filas.ejecutar(operador),
    crear: (operador, solicitud) => deExcel.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de las plantaciones: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDePlantaciones() {
  const piezas = piezasDeSiembras();
  const dependencias = dependenciasDePlantaciones(piezas);
  const ciclos = casosDeUsoDeCiclos(piezas);
  const crear = new CrearPlantacion(dependencias, ciclos.crear);
  const casos = {
    listar: new ListarPlantaciones(dependencias),
    obtener: new ObtenerPlantacion(dependencias),
    crear,
    editar: new EditarPlantacion(dependencias),
    eliminar: new EliminarPlantacion(dependencias),
  };
  return rutasPlantaciones(
    new PlantacionesControlador(casos),
    intercambioDePlantaciones(dependencias, { crear, ciclos }),
  );
}
