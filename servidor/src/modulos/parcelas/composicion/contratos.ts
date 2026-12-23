import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { AnularContrato } from '../aplicacion/casos-uso/contratos/anular-contrato.js';
import type { DependenciasDeContratos } from '../aplicacion/casos-uso/contratos/dependencias-de-contratos.js';
import {
  AbrirDocumentoDeContrato,
  SubirDocumentoDeContrato,
} from '../aplicacion/casos-uso/contratos/documento-del-contrato.js';
import { ContratosQueCubren } from '../aplicacion/casos-uso/contratos/contratos-que-cubren.js';
import { EditarContrato } from '../aplicacion/casos-uso/contratos/editar-contrato.js';
import { EliminarContrato } from '../aplicacion/casos-uso/contratos/eliminar-contrato.js';
import { ListarContratos } from '../aplicacion/casos-uso/contratos/listar-contratos.js';
import { ListarContratosParaExcel } from '../aplicacion/casos-uso/contratos/listar-contratos-para-excel.js';
import { ObtenerContrato } from '../aplicacion/casos-uso/contratos/obtener-contrato.js';
import { RegistrarContrato } from '../aplicacion/casos-uso/contratos/registrar-contrato.js';
import { RegistrarContratoDeExcel } from '../aplicacion/casos-uso/contratos/registrar-contrato-de-excel.js';
import { TerminarContrato } from '../aplicacion/casos-uso/contratos/terminar-contrato.js';
import type { DependenciasDeParcelas } from '../aplicacion/casos-uso/parcelas/dependencias-de-parcelas.js';
import type { FilaDeContratoEnExcel, SolicitudDeContratoEnExcel } from '../aplicacion/contratos-en-excel.js';
import { columnasDeContratos } from '../http/contratos.columnas.js';
import { ContratosControlador } from '../http/contratos.controlador.js';
import { esquemaContratoEnExcel } from '../http/contratos.esquemas-http.js';
import { rutasContratos } from '../http/contratos.rutas.js';
import { ConsultasArticulosParaExcel } from '../infraestructura/persistencia/consultas-articulos-para-excel.drizzle.js';
import { ConsultasUnidadesParaExcel } from '../infraestructura/persistencia/consultas-unidades-para-excel.drizzle.js';
import { ConsultasContratosDrizzle } from '../infraestructura/persistencia/consultas-contratos.drizzle.js';
import { ConsultasCuotasDrizzle } from '../infraestructura/persistencia/consultas-cuotas.drizzle.js';
import { ConsultasLocalidadesParaExcel } from '../infraestructura/persistencia/consultas-localidades-para-excel.drizzle.js';
import { RamasDeParcelasDrizzle } from '../infraestructura/persistencia/ramas-de-parcelas.drizzle.js';
import { ReferenciasDeContratosDrizzle } from '../infraestructura/persistencia/referencias-de-contratos.drizzle.js';
import { RepositorioContratosDrizzle } from '../infraestructura/persistencia/repositorio-contratos.drizzle.js';
import { RepositorioCuotasDrizzle } from '../infraestructura/persistencia/repositorio-cuotas.drizzle.js';

/** Lo que usan los contratos y sus cuotas de renta. */
export function dependenciasDeContratos(base: DependenciasDeParcelas): DependenciasDeContratos {
  return {
    ...base,
    contratos: new RepositorioContratosDrizzle(),
    consultasDeContratos: new ConsultasContratosDrizzle(),
    referencias: new ReferenciasDeContratosDrizzle(),
    ramas: new RamasDeParcelasDrizzle(),
    cuotas: new RepositorioCuotasDrizzle(),
    consultasDeCuotas: new ConsultasCuotasDrizzle(),
    correlativos: dependenciasCompartidas().correlativos,
    modulosActivos: new ModulosActivosDeLaCuentaEnRegistro(),
  };
}

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeContratos(dependencias: DependenciasDeContratos, registrar: RegistrarContrato) {
  const listar = new ListarContratosParaExcel(dependencias);
  const registrarDeExcel = new RegistrarContratoDeExcel(dependencias, registrar);
  return crearIntercambio<FilaDeContratoEnExcel, SolicitudDeContratoEnExcel>({
    nombre: 'Contratos de tenencia',
    columnas: columnasDeContratos({
      localidadId: opcionesDe(new ConsultasLocalidadesParaExcel(), 'nombre', 'codigo'),
      articuloId: opcionesDe(new ConsultasArticulosParaExcel(), 'nombre', 'codigo'),
      unidadDeEspecieId: opcionesDe(new ConsultasUnidadesParaExcel(), 'nombre', 'simbolo'),
    }),
    validar: validadorDeZod(esquemaContratoEnExcel),
    listar: (operador) => listar.ejecutar(operador),
    crear: (operador, solicitud) => registrarDeExcel.ejecutar(operador, solicitud),
  });
}

/** Raíz de composición de los contratos de tenencia. */
export function rutasDeContratos(base: DependenciasDeParcelas) {
  const dependencias = dependenciasDeContratos(base);
  const registrar = new RegistrarContrato(dependencias);
  const controlador = new ContratosControlador({
    listar: new ListarContratos(dependencias),
    obtener: new ObtenerContrato(dependencias),
    queCubren: new ContratosQueCubren(dependencias),
    registrar,
    editar: new EditarContrato(dependencias),
    terminar: new TerminarContrato(dependencias),
    anular: new AnularContrato(dependencias),
    eliminar: new EliminarContrato(dependencias),
    subirDocumento: new SubirDocumentoDeContrato(dependencias),
    abrirDocumento: new AbrirDocumentoDeContrato(dependencias),
  });
  return rutasContratos(controlador, intercambioDeContratos(dependencias, registrar));
}
