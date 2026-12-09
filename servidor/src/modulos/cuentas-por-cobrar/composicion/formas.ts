import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { ActualizarForma } from '../aplicacion/casos-uso/formas/actualizar-forma.js';
import { CrearForma } from '../aplicacion/casos-uso/formas/crear-forma.js';
import { EliminarForma } from '../aplicacion/casos-uso/formas/eliminar-forma.js';
import { ListarFormas } from '../aplicacion/casos-uso/formas/listar-formas.js';
import { ObtenerForma } from '../aplicacion/casos-uso/formas/obtener-forma.js';
import { aFilaExportadaDeForma, columnasDeFormas, type FilaExportadaDeForma } from '../http/formas.columnas.js';
import { FormasControlador } from '../http/formas.controlador.js';
import { rutasFormas } from '../http/formas.rutas.js';
import { ConsultasFormasDrizzle } from '../infraestructura/persistencia/consultas-formas.drizzle.js';
import { ConsultasNumeracionesDrizzle } from '../infraestructura/persistencia/consultas-numeraciones.drizzle.js';
import { ReferenciasDeFormaDrizzle } from '../infraestructura/persistencia/referencias-de-forma.drizzle.js';
import { RepositorioFormasDrizzle } from '../infraestructura/persistencia/repositorio-formas.drizzle.js';
import { RepositorioNumeracionesDrizzle } from '../infraestructura/persistencia/repositorio-numeraciones.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeFormas = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioFormasDrizzle(),
  consultas: new ConsultasFormasDrizzle(),
  referencias: new ReferenciasDeFormaDrizzle(),
  numeraciones: new RepositorioNumeracionesDrizzle(),
  consultasDeNumeraciones: new ConsultasNumeracionesDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeFormas>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarFormas(dependencias),
  obtener: new ObtenerForma(dependencias),
  crear: new CrearForma(dependencias),
  actualizar: new ActualizarForma(dependencias),
  eliminar: new EliminarForma(dependencias),
});

/** Las formas solo se exportan: nunca se importan (son pocas y llevan permisos propios). */
function intercambioDeFormas(listar: ListarFormas) {
  return crearIntercambio<FilaExportadaDeForma, never>({
    nombre: 'Formas de venta',
    columnas: columnasDeFormas,
    validar: () => ({ errores: [] }),
    listar: async (operador) => (await listar.ejecutar(operador)).map(aFilaExportadaDeForma),
    soloExportar: true,
    crear: () => {
      throw new Error('Las formas de venta no se importan.');
    },
  });
}

/** Raíz de composición de las formas de venta: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeFormas() {
  const casos = casosDeUso(dependenciasDeFormas());
  return rutasFormas(new FormasControlador(casos), intercambioDeFormas(casos.listar));
}
