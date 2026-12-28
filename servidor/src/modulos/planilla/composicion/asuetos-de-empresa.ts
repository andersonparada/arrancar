import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ActualizarAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/actualizar-asueto-de-empresa.js';
import { CrearAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/crear-asueto-de-empresa.js';
import { EliminarAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/eliminar-asueto-de-empresa.js';
import { ListarAsuetosDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/listar-asuetos-de-empresa.js';
import { ObtenerAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/obtener-asueto-de-empresa.js';
import type { AsuetoDeEmpresaDto, SolicitudDeAsuetoDeEmpresa } from '../aplicacion/dto/asueto-de-empresa.dto.js';
import { AsuetosDeEmpresaControlador } from '../http/asuetos-de-empresa.controlador.js';
import { columnasDeAsuetosDeEmpresa } from '../http/asuetos-de-empresa.columnas.js';
import { esquemaAsuetoDeEmpresa } from '../http/asuetos-de-empresa.esquemas-http.js';
import { rutasAsuetosDeEmpresa } from '../http/asuetos-de-empresa.rutas.js';
import { calendarioLaboralDePlanilla } from './cifras.js';
import { ConsultasAsuetosDeEmpresaDrizzle } from '../infraestructura/persistencia/consultas-asuetos-de-empresa.drizzle.js';
import { ConsultasLocalidadesParaExcel } from '../infraestructura/persistencia/consultas-localidades-para-excel.drizzle.js';
import { RepositorioAsuetosDeEmpresaDrizzle } from '../infraestructura/persistencia/repositorio-asuetos-de-empresa.drizzle.js';

const dependenciasDeAsuetosDeEmpresa = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  repositorio: new RepositorioAsuetosDeEmpresaDrizzle(),
  consultas: new ConsultasAsuetosDeEmpresaDrizzle(),
  reloj: dependenciasCompartidas().reloj,
  asuetosDeLey: (anio: number) => calendarioLaboralDePlanilla.asuetosDelAnio(anio),
  diasDeLaSemana: async ({ cuentaId, empresaId }: ContextoEmpresa) =>
    Number(await configuracion.lector.obtener('planilla.septimo.dias_de_la_semana', { cuentaId, empresaId })),
});

type Dependencias = ReturnType<typeof dependenciasDeAsuetosDeEmpresa>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarAsuetosDeEmpresa(dependencias),
  obtener: new ObtenerAsuetoDeEmpresa(dependencias),
  crear: new CrearAsuetoDeEmpresa(dependencias),
  actualizar: new ActualizarAsuetoDeEmpresa(dependencias),
  eliminar: new EliminarAsuetoDeEmpresa(dependencias),
});

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeAsuetosDeEmpresa(casos: ReturnType<typeof casosDeUso>) {
  return crearIntercambio<AsuetoDeEmpresaDto, SolicitudDeAsuetoDeEmpresa>({
    nombre: 'Asuetos de la empresa',
    columnas: columnasDeAsuetosDeEmpresa(opcionesDe(new ConsultasLocalidadesParaExcel(), 'nombre', 'codigo')),
    validar: validadorDeZod(esquemaAsuetoDeEmpresa),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los asuetos de la empresa: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeAsuetosDeEmpresa() {
  const casos = casosDeUso(dependenciasDeAsuetosDeEmpresa());
  return rutasAsuetosDeEmpresa(new AsuetosDeEmpresaControlador(casos), intercambioDeAsuetosDeEmpresa(casos));
}
