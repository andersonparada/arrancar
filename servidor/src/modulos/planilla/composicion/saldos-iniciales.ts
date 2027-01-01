import { HayTrabajadoresDrizzle } from '../infraestructura/persistencia/hay-trabajadores.drizzle.js';
import '../../core/contratos/empresas.contratos.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { contextoEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  ListarPersonasParaSaldo,
  ListarSaldosIniciales,
  ObtenerSaldoInicial,
  ObtenerTotalesDeSaldos,
} from '../aplicacion/casos-uso/saldos-iniciales/consultas-de-saldos-iniciales.js';
import { CorregirSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/corregir-saldo-inicial.js';
import { CrearSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/crear-saldo-inicial.js';
import type { DependenciasDeSaldosIniciales } from '../aplicacion/casos-uso/saldos-iniciales/dependencias-de-saldos-iniciales.js';
import { EliminarSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/eliminar-saldo-inicial.js';
import { RevisarCierreDeCargaEnPlanilla } from '../aplicacion/casos-uso/saldos-iniciales/revisar-cierre-de-carga-en-planilla.js';
import { ValidarFechaDeInicioEnPlanilla } from '../aplicacion/casos-uso/saldos-iniciales/validar-fecha-de-inicio-en-planilla.js';
import type { SaldoInicialDto, SolicitudDeSaldoInicial } from '../aplicacion/dto/saldo-inicial.dto.js';
import {
  aFilasDeTotales,
  columnasDeTotalesDeSaldos,
  type FilaDeTotalDeProvision,
} from '../http/saldos-iniciales-totales.columnas.js';
import { columnasDeSaldosIniciales } from '../http/saldos-iniciales.columnas.js';
import { SaldosInicialesControlador } from '../http/saldos-iniciales.controlador.js';
import { esquemaSaldoInicial } from '../http/saldos-iniciales.esquemas-http.js';
import { rutasSaldosIniciales } from '../http/saldos-iniciales.rutas.js';
import { ConfiguracionDeLaCargaEnConfiguracion } from '../infraestructura/configuracion-de-la-carga-en-configuracion.js';
import { PermisoDeMontosEnAutorizacion } from '../infraestructura/permiso-de-montos-en-autorizacion.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConsultasDeSaldosInicialesDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-iniciales.drizzle.js';
import { RepositorioDeSaldosInicialesDrizzle } from '../infraestructura/persistencia/repositorio-de-saldos-iniciales.drizzle.js';

function dependenciasDeSaldosIniciales(): DependenciasDeSaldosIniciales {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    repositorio: new RepositorioDeSaldosInicialesDrizzle(),
    consultas: new ConsultasDeSaldosInicialesDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    configuracion: new ConfiguracionDeLaCargaEnConfiguracion(),
    permisoDeMontos: new PermisoDeMontosEnAutorizacion(permisosDeUsuario),
    trabajadores: new HayTrabajadoresDrizzle(),
  };
}

/** Exportar e importar en Excel: cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeSaldos(
  dependencias: DependenciasDeSaldosIniciales,
  casos: { listar: ListarSaldosIniciales; crear: CrearSaldoInicial; personas: ListarPersonasParaSaldo },
) {
  return crearIntercambio<SaldoInicialDto, SolicitudDeSaldoInicial>({
    nombre: 'Saldos iniciales de planilla',
    columnas: columnasDeSaldosIniciales(
      opcionesDe(
        { listar: () => casos.personas.ejecutar({ ...contextoEnCurso(), esSuperacceso: false }) },
        'nombre',
        'codigo',
      ),
    ),
    validar: validadorDeZod(esquemaSaldoInicial),
    listar: (operador) => casos.listar.ejecutar(operador),
    crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
    notasDeInstrucciones: [
      'Cada fila es una persona que ya trabajaba al día anterior a la fecha de inicio de la empresa; se escribe por su nombre o su código.',
      'Lo que se deja vacío vale cero, salvo los días suspendidos: vacío es sin revisar y, si no hubo, se escribe 0. Los acumulados son de la relación laboral que estaba en curso al corte.',
      'Provisión de aguinaldo: lo devengado desde el 1-12 hasta el corte, sin lo pendiente del período anterior. Provisión de Bono 14: lo devengado desde el 1-7 hasta el corte, sin lo pendiente del período anterior. Lo pendiente va en su propia columna y la apertura contable suma las dos.',
      'Aguinaldo pendiente del período anterior: lo que se debía en la fecha del corte. Si en diciembre pagó solo la mitad, la otra mitad va aquí.',
      'Si el aguinaldo o el Bono 14 pendiente del período anterior es cero, escriba Sí en su columna «Confirmo … pendiente en Q0»: confirma que se pagó en su totalidad y el finiquito no lo volverá a pagar.',
    ],
  });
}

/** El Excel del cuadre propio de Planilla: los totales por tipo de provisión; solo se exporta. */
function intercambioDeTotales(totales: ObtenerTotalesDeSaldos) {
  return crearIntercambio<FilaDeTotalDeProvision, never>({
    nombre: 'Totales de saldos iniciales de planilla',
    columnas: columnasDeTotalesDeSaldos,
    validar: () => ({ errores: [] }),
    listar: async (operador) => aFilasDeTotales(await totales.ejecutar(operador)),
    soloExportar: true,
    crear: () => {
      throw new Error('Los totales de saldos iniciales no se importan.');
    },
  });
}

/** Planilla responde la revisión que Empresas pide antes de cerrar la carga y escucha el cambio de la fecha de inicio. */
function registrarEnElMediador(dependencias: DependenciasDeSaldosIniciales): void {
  const revisar = new RevisarCierreDeCargaEnPlanilla(dependencias);
  mediador.responder('planilla', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  const validarFecha = new ValidarFechaDeInicioEnPlanilla(dependencias);
  mediador.escuchar('planilla', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validarFecha.ejecutar(operador, aviso),
  );
}

/** Raíz de composición de los saldos iniciales de planilla: el único lugar donde se eligen las implementaciones. */
export function rutasDeSaldosIniciales() {
  const dependencias = dependenciasDeSaldosIniciales();
  registrarEnElMediador(dependencias);
  const casos = {
    listar: new ListarSaldosIniciales(dependencias),
    personas: new ListarPersonasParaSaldo(dependencias),
    obtener: new ObtenerSaldoInicial(dependencias),
    totales: new ObtenerTotalesDeSaldos(dependencias),
    crear: new CrearSaldoInicial(dependencias),
    corregir: new CorregirSaldoInicial(dependencias),
    eliminar: new EliminarSaldoInicial(dependencias),
  };
  return rutasSaldosIniciales(new SaldosInicialesControlador(casos), {
    saldos: intercambioDeSaldos(dependencias, casos),
    totales: intercambioDeTotales(casos.totales),
  });
}
