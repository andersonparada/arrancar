import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/bancos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/anular-deposito-de-efectivo.js';
import { DepositarEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/depositar-efectivo.js';
import {
  ListarDepositosDeEfectivo,
  ObtenerDepositoDeEfectivo,
  ReporteDeEfectivoSinDepositar,
} from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import { ObtenerTopeDelDeposito } from '../aplicacion/casos-uso/depositos-de-efectivo/obtener-tope-del-deposito.js';
import { DepositosDeEfectivoControlador } from '../http/depositos-de-efectivo.controlador.js';
import { rutasDeDepositosDeEfectivo } from '../http/depositos-de-efectivo.rutas.js';
import { OrdenesDeDepositoAlBancoEnMediador } from '../infraestructura/ordenes-de-deposito-en-mediador.js';
import { ConsultasDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/consultas-de-depositos-de-efectivo.drizzle.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { RepositorioDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/repositorio-de-depositos-de-efectivo.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/**
 * Raíz de composición de los depósitos de efectivo directo (§24.8-E): depositar, anular, ver y el reporte de efectivo
 * sin depositar. Bancos recibe la nota por el mediador, dentro de la misma transacción.
 */
export function rutasDeDepositosDeEfectivoComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj } = dependenciasCompartidas();
  const lecturas = new ConsultasDeDepositosDeEfectivoDrizzle();
  const paraEscribir = {
    guardia,
    auditoria,
    reloj,
    lecturas,
    depositos: new RepositorioDeDepositosDeEfectivoDrizzle(),
    banco: new OrdenesDeDepositoAlBancoEnMediador(),
    dinero: new DineroGuardadoDrizzle(),
  };
  const paraLeer = { guardia, depositos: lecturas, reloj };
  return rutasDeDepositosDeEfectivo(
    new DepositosDeEfectivoControlador({
      depositar: new DepositarEfectivo(paraEscribir),
      anular: new AnularDepositoDeEfectivo(paraEscribir),
      listar: new ListarDepositosDeEfectivo(paraLeer),
      obtener: new ObtenerDepositoDeEfectivo(paraLeer),
      pendientes: new ReporteDeEfectivoSinDepositar(paraLeer),
      tope: new ObtenerTopeDelDeposito({ guardia, reloj, dinero: paraEscribir.dinero }),
    }),
  );
}
