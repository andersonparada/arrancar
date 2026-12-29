import { CreacionDeCobrosDrizzle } from '../infraestructura/persistencia/creacion-de-cobros.consulta.js';
import { ligadosPorSuOrigen } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import { movimientosLigadosACobros } from '../dominio/cobros/cobros-que-ligan.js';
import {
  cobrosDeLasNotas,
  movimientosDeVentasEnPie,
} from '../infraestructura/persistencia/movimientos-ligados.consulta.js';
import { ControlDelGuardadoDrizzle } from '../infraestructura/persistencia/control-del-guardado.drizzle.js';
import { RevisionDeDirectosDrizzle } from '../infraestructura/persistencia/revision-de-directos.drizzle.js';
import { LibroDeVentasActivoEnRegistro } from '../infraestructura/libro-de-ventas-activo.js';
import { ReporteDeCobrosDirectos } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { RastroDelTopeDirectoDrizzle } from '../infraestructura/persistencia/rastro-del-tope-directo.consulta.js';
import { DineroGuardadoDrizzle } from '../infraestructura/persistencia/dinero-guardado.drizzle.js';
import { ConsultasDelEfectivoDirectoDrizzle } from '../infraestructura/persistencia/consultas-del-efectivo-directo.drizzle.js';
import type { FastifyPluginAsync } from 'fastify';
import { mediador } from '../../core/mediador/contexto.js';
import '../../core/contratos/bancos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ListarCobros, ObtenerCobro, ObtenerReciboDeCobro } from '../aplicacion/casos-uso/cobros/leer-cobros.js';
import { NotasDeBancosParaCajaDrizzle } from '../infraestructura/persistencia/notas-de-bancos-para-caja.drizzle.js';
import { AtenderMovimientoPorCambiar } from '../aplicacion/casos-uso/cobros/atender-movimiento-por-cambiar.js';
import { ListarAntecedentesDeRetenciones } from '../aplicacion/casos-uso/cobros/listar-antecedentes-de-retenciones.js';
import { ObtenerClaseDeReciboSugerida } from '../aplicacion/casos-uso/cobros/obtener-clase-de-recibo-sugerida.js';
import { RegistrarChequeRechazado } from '../aplicacion/casos-uso/cobros/registrar-cheque-rechazado.js';
import { PrepararRechazo } from '../aplicacion/casos-uso/cobros/preparar-rechazo.js';
import { QuitarRetencionDeCobro } from '../aplicacion/casos-uso/cobros/quitar-retencion-de-cobro.js';
import { AnulacionDeCobrosDrizzle } from '../infraestructura/persistencia/anulacion-de-cobros.drizzle.js';
import { RepositorioDeCrucesDrizzle } from '../infraestructura/persistencia/repositorio-de-cruces.drizzle.js';
import { RetencionesAplicadasDrizzle } from '../infraestructura/persistencia/retenciones-aplicadas.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { RegistrarCobro } from '../aplicacion/casos-uso/cobros/registrar-cobro.js';
import { CobrosControlador } from '../http/cobros.controlador.js';
import { rutasDeCobros } from '../http/cobros.rutas.js';
import {
  EntornoDelCobroEnElSistema,
  ConfiguracionDeCobrosEnElSistema,
} from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { SaldosInicialesDrizzle } from '../infraestructura/persistencia/saldos-iniciales.drizzle.js';
import {
  BancoDelRechazoEnMediador,
  OrdenesAlBancoEnMediador,
  RetencionesDelLibroEnMediador,
} from '../infraestructura/ordenes-de-cobros-en-mediador.js';
import { AutorizacionesDeOperacionDrizzle } from '../infraestructura/persistencia/autorizaciones-de-operacion.drizzle.js';
import { ClasesDeFormasDrizzle } from '../infraestructura/persistencia/clases-de-formas.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { DeudaPorClaseDrizzle } from '../infraestructura/persistencia/deuda-por-clase.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { NotasDeBancosDrizzle } from '../infraestructura/persistencia/notas-de-bancos.drizzle.js';
import { NumeradorDeRecibosDrizzle } from '../infraestructura/persistencia/numerador-de-recibos.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeDevolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones.drizzle.js';
import { RepositorioDeCobrosDrizzle } from '../infraestructura/persistencia/repositorio-de-cobros.drizzle.js';
import { RepositorioDeDepositosDeEfectivoDrizzle } from '../infraestructura/persistencia/repositorio-de-depositos-de-efectivo.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeRechazosDrizzle } from '../infraestructura/persistencia/repositorio-de-rechazos.drizzle.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';
import { cobrosConReserva } from './intereses.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../aplicacion/guardia-de-funciones.js';

/** Las retenciones del cliente y lo que el cobro lee de la carga inicial (la fecha de inicio y lo que se cargó). */
const deRetencionesYCarga = () => ({
  retenciones: new RetencionesDelLibroEnMediador(),
  saldosIniciales: new SaldosInicialesDrizzle(),
  cargaInicial: new CargaInicialEnMediador(),
  cabida: new CabidaDeMovimientosDrizzle(),
  ajustesDeConteo: new RepositorioDeAjustesDeConteoDrizzle(),
});

/** Lo que necesita registrar un cobro, con las implementaciones reales. */
function dependenciasDeCobrar(lecturas: ConsultasDeCobrosDrizzle) {
  const guardia = guardiaDeFunciones();
  const { publicadorDeEventos, auditoria, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia,
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    documentos: new RepositorioDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    cobros: cobrosConReserva(),
    lecturas,
    numerador: new NumeradorDeRecibosDrizzle(correlativos),
    deudas: new DeudaPorClaseDrizzle(),
    notas: new NotasDeBancosDrizzle(),
    banco: new OrdenesAlBancoEnMediador(),
    ...deRetencionesYCarga(),
    libro: new LibroDeVentasEnMediador(),
    entorno: new EntornoDelCobroEnElSistema(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
    autorizaciones: new AutorizacionesDeOperacionDrizzle(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    tope: new ConfiguracionDeCobrosEnElSistema(),
  };
}

/** Lo que necesita registrar el rechazo de un cheque. */
function dependenciasDeRechazar(lecturas: ConsultasDeCobrosDrizzle) {
  const { publicadorDeEventos, auditoria, reloj } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    lecturas,
    rechazos: new RepositorioDeRechazosDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    anulaciones: new AnulacionDeCobrosDrizzle(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    cruces: new RepositorioDeCrucesDrizzle(),
    banco: new BancoDelRechazoEnMediador(),
    libro: new LibroDeVentasEnMediador(),
    entorno: new EntornoDelCobroEnElSistema(),
    cargaInicial: new CargaInicialEnMediador(),
  };
}

/** El rechazo de un cheque y lo que se puede quitar después. */
function correccionesDeCobros(lecturas: ConsultasDeCobrosDrizzle) {
  const rechazar = dependenciasDeRechazar(lecturas);
  return {
    rechazar: new RegistrarChequeRechazado(rechazar),
    prepararRechazo: new PrepararRechazo(rechazar),
    quitarRetencion: new QuitarRetencionDeCobro({
      ...rechazar,
      saldos: new SaldosDeCobrosDrizzle(),
      aplicadas: new RetencionesAplicadasDrizzle(),
      retenciones: new RetencionesDelLibroEnMediador(),
    }),
  };
}

/** Bancos avisa antes de cambiar un movimiento: el de un cobro o una devolución se anula desde aquí. */
function escucharCambiosDeBancos(guardia: ReturnType<typeof guardiaDeFunciones>): void {
  const atender = new AtenderMovimientoPorCambiar({
    guardia,
    cobros: new RepositorioDeCobrosDrizzle(),
    depositos: new RepositorioDeDepositosDeEfectivoDrizzle(),
    depositosDeCaja: new NotasDeBancosParaCajaDrizzle(),
    devoluciones: new RepositorioDeDevolucionesDrizzle(),
  });
  mediador.escuchar('cuentas-por-cobrar', 'bancos.movimiento_por_cambiar', (aviso, operador) =>
    atender.ejecutar(operador, aviso),
  );
  responderMovimientosLigados();
}

/** La pregunta de Bancos por los movimientos con cobros o que generó Ventas y cobros. */
function responderMovimientosLigados(): void {
  mediador.responder('cuentas-por-cobrar', 'bancos.movimientos_ligados', async ({ movimientoIds, generadosPor }) => {
    const { deCaja, enPie } = await movimientosDeVentasEnPie(generadosPor['cuentas-por-cobrar'] ?? []);
    return [
      ...movimientosLigadosACobros(await cobrosDeLasNotas(movimientoIds)),
      ...ligadosPorSuOrigen('cuentas-por-cobrar', deCaja, 'deposito_de_caja'),
      ...ligadosPorSuOrigen('cuentas-por-cobrar', enPie),
    ];
  });
}

function reporteDeDirectos(paraLeer: {
  guardia: GuardiaDeFunciones;
  cobros: ConsultasDeCobrosDrizzle;
  reloj: Reloj;
}): ReporteDeCobrosDirectos {
  return new ReporteDeCobrosDirectos({
    ...paraLeer,
    efectivo: new ConsultasDelEfectivoDirectoDrizzle(),
    dinero: new DineroGuardadoDrizzle(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
    rastroDelTope: new RastroDelTopeDirectoDrizzle(),
    revision: new RevisionDeDirectosDrizzle(),
    guardado: new ControlDelGuardadoDrizzle(),
    libroDeVentas: new LibroDeVentasActivoEnRegistro(),
  });
}

/**
 * Raíz de composición de los cobros: registrar (depósito, nota ligada, solo retenciones y directo), rechazar un cheque, listar, ver, el
 * recibo, el reporte de lo cobrado sin caja ni banco y el de anticipos de servicio vencidos. También atiende el aviso de
 * Bancos antes de cambiar la nota de un cobro. La publicación del evento va dentro de la transacción del cobro.
 */
export function rutasDeCobrosComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { reloj } = dependenciasCompartidas();
  const lecturas = new ConsultasDeCobrosDrizzle();
  const paraLeer = { guardia, cobros: lecturas, reloj };
  escucharCambiosDeBancos(guardia);
  return rutasDeCobros(
    new CobrosControlador({
      registrar: new RegistrarCobro(dependenciasDeCobrar(lecturas)),
      ...correccionesDeCobros(lecturas),
      listar: new ListarCobros(paraLeer),
      obtener: new ObtenerCobro({
        ...paraLeer,
        rastro: new CreacionDeCobrosDrizzle(),
        configuracion: new ConfiguracionDeCobrosEnElSistema(),
      }),
      recibo: new ObtenerReciboDeCobro(paraLeer),
      antecedentes: new ListarAntecedentesDeRetenciones({ guardia, cobros: new RepositorioDeCobrosDrizzle() }),
      claseSugerida: new ObtenerClaseDeReciboSugerida({ guardia, formas: new ClasesDeFormasDrizzle() }),
      reporteDeDirectos: reporteDeDirectos(paraLeer),
    }),
  );
}
