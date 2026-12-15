import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ActualizarFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/actualizar-fiesta-local.js';
import { CrearFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/crear-fiesta-local.js';
import { EliminarFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/eliminar-fiesta-local.js';
import { ListarFiestasLocales } from '../aplicacion/casos-uso/fiestas-locales/listar-fiestas-locales.js';
import { ObtenerFiestaLocal } from '../aplicacion/casos-uso/fiestas-locales/obtener-fiesta-local.js';
import type { FiestaLocalDto, SolicitudDeFiestaLocal } from '../aplicacion/dto/fiesta-local.dto.js';
import { FiestasLocalesControlador } from '../http/fiestas-locales.controlador.js';
import { columnasDeFiestasLocales } from '../http/fiestas-locales.columnas.js';
import { esquemaFiestaLocal } from '../http/fiestas-locales.esquemas-http.js';
import { rutasFiestasLocales } from '../http/fiestas-locales.rutas.js';
import { ConsultasFiestasLocalesDrizzle } from '../infraestructura/persistencia/consultas-fiestas-locales.drizzle.js';
import { ConsultasLocalidadesParaExcel } from '../infraestructura/persistencia/consultas-localidades-para-excel.drizzle.js';
import { RepositorioFiestasLocalesDrizzle } from '../infraestructura/persistencia/repositorio-fiestas-locales.drizzle.js';

const dependenciasDeFiestasLocales = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioFiestasLocalesDrizzle(),
  consultas: new ConsultasFiestasLocalesDrizzle(),
});

type Dependencias = ReturnType<typeof dependenciasDeFiestasLocales>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarFiestasLocales(dependencias),
  obtener: new ObtenerFiestaLocal(dependencias),
  crear: new CrearFiestaLocal(dependencias),
  actualizar: new ActualizarFiestaLocal(dependencias),
  eliminar: new EliminarFiestaLocal(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeFiestasLocales(casos: ReturnType<typeof casosDeUso>) {
  return crearIntercambio<FiestaLocalDto, SolicitudDeFiestaLocal>({
    nombre: 'Fiestas locales',
    columnas: columnasDeFiestasLocales(opcionesDe(new ConsultasLocalidadesParaExcel(), 'nombre', 'codigo')),
    validar: validadorDeZod(esquemaFiestaLocal),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de las fiestas locales: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeFiestasLocales() {
  const casos = casosDeUso(dependenciasDeFiestasLocales());
  return rutasFiestasLocales(new FiestasLocalesControlador(casos), intercambioDeFiestasLocales(casos));
}
