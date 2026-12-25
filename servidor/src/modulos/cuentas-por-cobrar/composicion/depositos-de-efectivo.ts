import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/bancos.contratos.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { CorregirDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/corregir-deposito-de-efectivo.js';
import { ObtenerTopeDeLaCorreccion } from '../aplicacion/casos-uso/depositos-de-efectivo/obtener-tope-de-la-correccion.js';
import { CierresDelDepositoEnMediador } from '../infraestructura/cierres-del-deposito-en-mediador.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/anular-deposito-de-efectivo.js';
import { DepositarEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/depositar-efectivo.js';
import {
  ListarDepositosDeEfectivo,
  ObtenerDepositoDeEfectivo,
  ReporteDeEfectivoSinDepositar,
  ReporteDelDineroSinDepositar,
} from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import { ObtenerTopeDelDeposito } from '../aplicacion/casos-uso/depositos-de-efectivo/obtener-tope-del-deposito.js';
import { RecorteDeSaldosDelDeposito } from '../aplicacion/apoyo/depositos-de-efectivo/recorte-de-saldos.js';
import { DepositosDeEfectivoControlador } from '../http/depositos-de-efectivo.controlador.js';
import { rutasDeDepositosDeEfectivo } from '../http/depositos-de-efectivo.rutas.js';
import { OrdenesDeDepositoAlBancoEnMediador } from '../infraestructura/ordenes-de-deposito-en-mediador.js';
import { ConsultasDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/consultas-de-depositos-de-efectivo.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/repositorio-de-depositos-de-efectivo.drizzle.js';
import type { DependenciasDeLeerDepositos } from '../aplicacion/apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import type { DineroGuardado } from '../aplicacion/puertos/puerto-del-dinero-guardado.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Lo que además necesita corregir un depósito: los cierres y la autorización de otra persona. */
function piezasParaCorregir() {
  return {
    cierres: new CierresDelDepositoEnMediador(new PeriodosContablesEnMediador()),
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    cajas: new ConsultasDeCajasDrizzle(),
    permisosDeUsuario,
  };
}

/** Los casos de uso que solo leen. */
function consultas(paraLeer: DependenciasDeLeerDepositos, dinero: DineroGuardado) {
  const { guardia, reloj } = paraLeer;
  return {
    listar: new ListarDepositosDeEfectivo(paraLeer),
    obtener: new ObtenerDepositoDeEfectivo(paraLeer),
    pendientes: new ReporteDeEfectivoSinDepositar(paraLeer),
    reporte: new ReporteDelDineroSinDepositar({ ...paraLeer, dinero }),
    tope: new ObtenerTopeDelDeposito({ guardia, reloj, dinero }),
  };
}

/**
 * Raíz de composición de los depósitos de efectivo directo (§24.8-E): depositar, anular, ver y el reporte de efectivo
 * sin depositar. Bancos recibe la nota por el mediador, dentro de la misma transacción.
 */
export function rutasDeDepositosDeEfectivoComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj, publicadorDeEventos: publicadorEventos } = dependenciasCompartidas();
  const lecturas = new ConsultasDeDepositosDeEfectivoDrizzle();
  const paraEscribir = {
    ...{ guardia, auditoria, publicadorEventos, reloj, lecturas },
    depositos: new RepositorioDeDepositosDeEfectivoDrizzle(),
    banco: new OrdenesDeDepositoAlBancoEnMediador(),
    dinero: new DineroGuardadoDrizzle(),
    ajustesDeConteo: new RepositorioDeAjustesDeConteoDrizzle(),
  };
  const paraLeer = { guardia, depositos: lecturas, reloj };
  const paraCorregir = { ...paraEscribir, ...piezasParaCorregir() };
  const casos = {
    depositar: new DepositarEfectivo(paraEscribir),
    anular: new AnularDepositoDeEfectivo(paraEscribir),
    corregir: new CorregirDepositoDeEfectivo(paraCorregir),
    topeDeCorreccion: new ObtenerTopeDeLaCorreccion(paraCorregir),
    ...consultas(paraLeer, paraEscribir.dinero),
  };
  const recorte = new RecorteDeSaldosDelDeposito(permisosDeUsuario);
  return rutasDeDepositosDeEfectivo(new DepositosDeEfectivoControlador(casos, recorte));
}
