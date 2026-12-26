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
import { CorregirPago } from '../aplicacion/casos-uso/pagos/corregir-pago.js';
import { GenerarArchivoDeBanca } from '../aplicacion/casos-uso/pagos/generar-archivo-de-banca.js';
import { PagarConCheques } from '../aplicacion/casos-uso/pagos/pagar-con-cheques.js';
import { PagarPorTransferencia } from '../aplicacion/casos-uso/pagos/pagar-por-transferencia.js';
import { PagarSinBanco } from '../aplicacion/casos-uso/pagos/pagar-sin-banco.js';
import { AbrirRetiro } from '../aplicacion/casos-uso/retiros/abrir-retiro.js';
import { AnularRetiro } from '../aplicacion/casos-uso/retiros/anular-retiro.js';
import { LiquidarRetiro } from '../aplicacion/casos-uso/retiros/liquidar-retiro.js';
import { MarcarEntregado } from '../aplicacion/casos-uso/retiros/marcar-entregado.js';
import { RepartirRetiro } from '../aplicacion/casos-uso/retiros/repartir-retiro.js';
import { DeshacerEntregaDeAnticipo } from '../aplicacion/casos-uso/entregas/deshacer-entrega-de-anticipo.js';
import { DeshacerEntregaDeRecibo } from '../aplicacion/casos-uso/pagos/deshacer-entrega-de-recibo.js';
import { RepositorioDeCondonacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-condonaciones.drizzle.js';
import { AsignarAnticipoARetiro } from '../aplicacion/casos-uso/entregas/asignar-anticipo-a-retiro.js';
import { EntregarAnticipoDeRetiro } from '../aplicacion/casos-uso/entregas/entregar-anticipo-de-retiro.js';
import { ListarAnticiposDelRetiro } from '../aplicacion/casos-uso/entregas/listar-anticipos-del-retiro.js';
import { QuitarAnticipoDelRetiro } from '../aplicacion/casos-uso/entregas/quitar-anticipo-del-retiro.js';
import { AnticiposDeRetiroControlador, rutasDeAnticiposDeRetiro } from '../http/anticipos-de-retiro.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';
import { RepositorioDeEntregasDrizzle } from '../infraestructura/persistencia/repositorio-de-entregas.drizzle.js';
import { PoliticasDeAnticiposEnConfiguracion } from '../infraestructura/politicas-de-anticipos-en-configuracion.js';
import { DineroGuardadoEnMediador } from '../infraestructura/dinero-guardado-en-mediador.js';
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
import { PagosDeRetencionesDrizzle } from '../infraestructura/persistencia/pagos-de-retenciones.drizzle.js';
import { RepositorioDeAbonosDrizzle } from '../infraestructura/persistencia/repositorio-de-abonos.drizzle.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { PoliticasDePagosEnConfiguracion } from '../infraestructura/politicas-de-pagos-en-configuracion.js';
import { PoliticasDeDeclaracionesEnConfiguracion } from '../infraestructura/politicas-de-declaraciones-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';
import { ConsultasDeDeclaracionesDrizzle } from '../infraestructura/persistencia/consultas-de-declaraciones.drizzle.js';
import { RepositorioDePagosDeIsrDrizzle } from '../infraestructura/persistencia/repositorio-de-pagos-de-isr.drizzle.js';
import { InicioContableEnMediador } from '../infraestructura/inicio-contable-en-mediador.js';
import { EmbargosDelFiniquitoDrizzle } from '../infraestructura/persistencia/embargos-del-finiquito.drizzle.js';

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
    retenciones: new PagosDeRetencionesDrizzle(),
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
  const anticipos = controladorDeAnticiposDeRetiro(dependencias);
  return async (app, opciones) => {
    await rutasDePagos(controladorDePagos(dependencias), controladorDeRetiros(dependencias))(app, opciones);
    await rutasDeAnticiposDeRetiro(anticipos)(app, opciones);
  };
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
    dineroGuardado: new DineroGuardadoEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    politicas: new PoliticasDePagosEnConfiguracion(lectorDeCifras),
    custodios: new CustodiosDeRetirosDrizzle(),
    terceros: new TercerosDeLaCuentaDrizzle(),
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    politicasContables: new PoliticasContablesEnConfiguracion(new VigenciasDeProvisionesDrizzle()),
    operaciones: new RegistroDeOperacionesDrizzle(),
    embargosDelFiniquito: new EmbargosDelFiniquitoDrizzle(),
    inicioContable: new InicioContableEnMediador(),
    ...delIsrRetenido(),
  };
}

/** Lo que pagar y corregir miran del ISR retenido: en qué mes cuenta y si ese mes ya se pagó a la SAT. */
function delIsrRetenido(): Pick<DependenciasDePagos, 'politicasDelIsr' | 'pagosDeIsr' | 'isrDelMes'> {
  return {
    politicasDelIsr: new PoliticasDeDeclaracionesEnConfiguracion(),
    pagosDeIsr: new RepositorioDePagosDeIsrDrizzle(),
    isrDelMes: new ConsultasDeDeclaracionesDrizzle(),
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
    corregir: new CorregirPago(dependencias),
    entregar: new MarcarEntregado(dependencias),
    deshacerEntrega: new DeshacerEntregaDeRecibo({
      ...dependencias,
      politicasDeAnticipos: new PoliticasDeAnticiposEnConfiguracion(),
    }),
    archivoDeBanca: new GenerarArchivoDeBanca(dependencias),
  });
}

function controladorDeRetiros(dependencias: DependenciasDePagos) {
  return new RetirosControlador({
    listar: new ListarRetiros(dependencias),
    obtener: new ObtenerRetiro(dependencias),
    abrir: new AbrirRetiro({ ...dependencias, politicasDeAnticipos: new PoliticasDeAnticiposEnConfiguracion() }),
    repartir: new RepartirRetiro(dependencias),
    liquidar: new LiquidarRetiro(dependencias),
    anular: new AnularRetiro(dependencias),
  });
}

function controladorDeAnticiposDeRetiro(dependencias: DependenciasDePagos) {
  const completas = {
    ...dependencias,
    entregas: new RepositorioDeEntregasDrizzle(),
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultasDeDescuentos: new ConsultasDeDescuentosDrizzle(),
    politicasDeAnticipos: new PoliticasDeAnticiposEnConfiguracion(),
  };
  return new AnticiposDeRetiroControlador({
    listar: new ListarAnticiposDelRetiro(completas),
    asignar: new AsignarAnticipoARetiro(completas),
    quitar: new QuitarAnticipoDelRetiro(completas),
    entregar: new EntregarAnticipoDeRetiro(completas),
    deshacer: new DeshacerEntregaDeAnticipo({ ...completas, condonaciones: new RepositorioDeCondonacionesDrizzle() }),
  });
}
