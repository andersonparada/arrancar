import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { FijarReservaDelRecibo } from '../aplicacion/apoyo/intereses/reserva-al-recibo.js';
import type { DependenciasDeIntereses } from '../aplicacion/apoyo/intereses/dependencias-de-intereses.js';
import {
  CalcularInteresesDelCliente,
  ReporteDeInteresesCorridos,
} from '../aplicacion/casos-uso/intereses/calculo-de-intereses.js';
import {
  ApagarIntereses,
  EncenderIntereses,
  ObtenerEstadoDeIntereses,
} from '../aplicacion/casos-uso/intereses/encendido-de-intereses.js';
import { CondonarInteres, DocumentarIntereses } from '../aplicacion/casos-uso/intereses/liquidacion-de-intereses.js';
import {
  AbrirPactoFirmado,
  ListarPactosDeInteres,
  RegistrarPactoDeInteres,
  SubirPactoFirmado,
  TerminarPactoDeInteres,
} from '../aplicacion/casos-uso/intereses/pactos-de-interes.js';
import { ReservaDeInteresesDelRecibo } from '../aplicacion/casos-uso/intereses/reserva-de-intereses-del-recibo.js';
import { excelDeReporte } from '../http/excel-de-reporte-de-cartera.js';
import { hojaDeInteresesCorridos } from '../http/hoja-de-intereses-corridos.js';
import { InteresesControlador } from '../http/intereses.controlador.js';
import { rutasDeIntereses } from '../http/intereses.rutas.js';
import { InteresesEnConfiguracion } from '../infraestructura/intereses-en-configuracion.js';
import { RepositorioDeActivacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-activaciones-de-intereses.drizzle.js';
import { RepositorioDeCobrosConReserva } from '../infraestructura/persistencia/repositorio-de-cobros-con-reserva.drizzle.js';
import { NotasDeVentaDrizzle } from '../infraestructura/persistencia/notas-de-venta.drizzle.js';
import { RepositorioDeInteresesDrizzle } from '../infraestructura/persistencia/repositorio-de-intereses.drizzle.js';
import { RepositorioDePactosDeInteresDrizzle } from '../infraestructura/persistencia/repositorio-de-pactos-de-interes.drizzle.js';
import { RegimenDeInteresesEnLaEmpresa } from '../infraestructura/regimen-de-intereses.js';
import { guardiaDeFunciones } from './funciones.js';

/** Los cobros que dejan en el recibo su reserva de intereses al registrarse. */
export const cobrosConReserva = () =>
  new RepositorioDeCobrosConReserva(new FijarReservaDelRecibo(dependenciasDeIntereses()));

export function dependenciasDeIntereses(): DependenciasDeIntereses {
  const { auditoria, reloj, documentos } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    auditoria,
    reloj,
    documentos,
    activaciones: new RepositorioDeActivacionesDrizzle(),
    pactos: new RepositorioDePactosDeInteresDrizzle(),
    intereses: new RepositorioDeInteresesDrizzle(),
    configuracion: new InteresesEnConfiguracion(),
    notasEnTramite: new NotasDeVentaDrizzle(),
    regimen: new RegimenDeInteresesEnLaEmpresa(),
  };
}

/** Raíz de composición del interés por mora (VCJ-15). */
export function rutasDeInteresesComponidas(): FastifyPluginAsync {
  const todo = dependenciasDeIntereses();
  const corridos = new ReporteDeInteresesCorridos(todo);
  const controlador = new InteresesControlador({
    estado: new ObtenerEstadoDeIntereses(todo),
    encender: new EncenderIntereses(todo),
    apagar: new ApagarIntereses(todo),
    pactos: new ListarPactosDeInteres(todo),
    pactar: new RegistrarPactoDeInteres(todo),
    terminar: new TerminarPactoDeInteres(todo),
    subir: new SubirPactoFirmado(todo),
    abrir: new AbrirPactoFirmado(todo),
    calcular: new CalcularInteresesDelCliente(todo),
    corridos,
    documentar: new DocumentarIntereses(todo),
    condonar: new CondonarInteres(todo),
    reserva: new ReservaDeInteresesDelRecibo({ ...todo, permisosDeUsuario }),
  });
  const excel = excelDeReporte<{ hasta?: string }>('Intereses corridos sin documentar', async (operador, filtro) =>
    hojaDeInteresesCorridos(await corridos.ejecutar(operador, filtro)),
  );
  return rutasDeIntereses(controlador, excel);
}

/** Con el interés encendido la sesión lo dice, para que aparezca en el menú; apagado no agrega nada. */
export async function valoresDeSesionDeIntereses(): Promise<Record<string, unknown>> {
  const ultima = await new RepositorioDeActivacionesDrizzle().ultima();
  return ultima?.encendido ? { 'cuentas-por-cobrar.funciones.intereses': true } : {};
}
