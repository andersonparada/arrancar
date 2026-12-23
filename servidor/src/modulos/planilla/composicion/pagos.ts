import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import '../../core/contratos/bancos.contratos.js';
import { ligadoPorSuOrigen } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { movimientosDePlanillaEnPie } from '../infraestructura/persistencia/movimientos-ligados.consulta.js';
import { AnularPago } from '../aplicacion/casos-uso/pagos/anular-pago.js';
import { AtenderMovimientoPorCambiar } from '../aplicacion/casos-uso/pagos/atender-movimiento-por-cambiar.js';
import {
  ListarPagos,
  ListarRetiros,
  ObtenerPago,
  ObtenerRetiro,
} from '../aplicacion/casos-uso/pagos/consultas-de-pagos.js';
import type { DependenciasDePagos } from '../aplicacion/casos-uso/pagos/dependencias-de-pagos.js';
import { GenerarArchivoDeBanca } from '../aplicacion/casos-uso/pagos/generar-archivo-de-banca.js';
import { PagarConCheques } from '../aplicacion/casos-uso/pagos/pagar-con-cheques.js';
import { PagarPorTransferencia } from '../aplicacion/casos-uso/pagos/pagar-por-transferencia.js';
import { PagarSinBanco } from '../aplicacion/casos-uso/pagos/pagar-sin-banco.js';
import { AbrirRetiro } from '../aplicacion/casos-uso/retiros/abrir-retiro.js';
import { AnularRetiro } from '../aplicacion/casos-uso/retiros/anular-retiro.js';
import { LiquidarRetiro } from '../aplicacion/casos-uso/retiros/liquidar-retiro.js';
import { MarcarEntregado } from '../aplicacion/casos-uso/retiros/marcar-entregado.js';
import { RepartirRetiro } from '../aplicacion/casos-uso/retiros/repartir-retiro.js';
import { PagosControlador } from '../http/pagos.controlador.js';
import { rutasDePagos } from '../http/pagos.rutas.js';
import { RetirosControlador } from '../http/retiros.controlador.js';
import { CustodiosDeRetirosDrizzle } from '../infraestructura/custodios-de-retiros.drizzle.js';
import { TercerosDeLaCuentaDrizzle } from '../infraestructura/terceros-de-la-cuenta.drizzle.js';
import { VigenciasDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { PoliticasContablesEnConfiguracion } from '../infraestructura/politicas-contables-en-configuracion.js';
import { OrdenesABancosEnMediador } from '../infraestructura/ordenes-a-bancos-en-mediador.js';
import { ConsultasDePagosDrizzle } from '../infraestructura/persistencia/consultas-de-pagos.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDePagosDrizzle } from '../infraestructura/persistencia/repositorio-de-pagos.drizzle.js';
import { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { RepositorioDeRetirosDrizzle } from '../infraestructura/persistencia/repositorio-de-retiros.drizzle.js';
import { RepositorioDeAbonosDrizzle } from '../infraestructura/persistencia/repositorio-de-abonos.drizzle.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { PoliticasDePagosEnConfiguracion } from '../infraestructura/politicas-de-pagos-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';

/**
 * Raíz de composición de los pagos y retiros de efectivo. También atiende el aviso de Bancos antes de cambiar el
 * movimiento de un pago o de un retiro: se anulan desde Planilla.
 */
export function rutasDePagosComponidas(): FastifyPluginAsyncZod {
  const dependencias = dependenciasDePagos();
  const atender = new AtenderMovimientoPorCambiar({
    ...dependencias,
    descuentos: new ConsultasDeDescuentosDrizzle(),
    abonos: new RepositorioDeAbonosDrizzle(),
  });
  mediador.escuchar('planilla', 'bancos.movimiento_por_cambiar', (aviso, operador) =>
    atender.ejecutar(operador, aviso),
  );
  // Vale también para lo de las declaraciones: es una sola respuesta por módulo.
  mediador.responder('planilla', 'bancos.movimientos_ligados', async ({ generadosPor }) =>
    (await movimientosDePlanillaEnPie(generadosPor.planilla ?? [])).map(({ id, caso }) =>
      ligadoPorSuOrigen('planilla', id, caso ?? undefined),
    ),
  );
  return rutasDePagos(controladorDePagos(dependencias), controladorDeRetiros(dependencias));
}

function dependenciasDePagos(): DependenciasDePagos {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    correlativos: compartidas.correlativos,
    planillas: new RepositorioDePlanillasDrizzle(),
    pagos: new RepositorioDePagosDrizzle(),
    retiros: new RepositorioDeRetirosDrizzle(),
    consultas: new ConsultasDePagosDrizzle(),
    bancos: new OrdenesABancosEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    politicas: new PoliticasDePagosEnConfiguracion(lectorDeCifras),
    custodios: new CustodiosDeRetirosDrizzle(),
    terceros: new TercerosDeLaCuentaDrizzle(),
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    politicasContables: new PoliticasContablesEnConfiguracion(new VigenciasDeProvisionesDrizzle()),
    operaciones: new RegistroDeOperacionesDrizzle(),
  };
}

function controladorDePagos(dependencias: DependenciasDePagos) {
  return new PagosControlador({
    listar: new ListarPagos(dependencias),
    obtener: new ObtenerPago(dependencias),
    transferencia: new PagarPorTransferencia(dependencias),
    cheques: new PagarConCheques(dependencias),
    sinBanco: new PagarSinBanco(dependencias),
    anular: new AnularPago(dependencias),
    entregar: new MarcarEntregado(dependencias),
    archivoDeBanca: new GenerarArchivoDeBanca(dependencias),
  });
}

function controladorDeRetiros(dependencias: DependenciasDePagos) {
  return new RetirosControlador({
    listar: new ListarRetiros(dependencias),
    obtener: new ObtenerRetiro(dependencias),
    abrir: new AbrirRetiro(dependencias),
    repartir: new RepartirRetiro(dependencias),
    liquidar: new LiquidarRetiro(dependencias),
    anular: new AnularRetiro(dependencias),
  });
}
