import type { FastifyPluginAsync } from 'fastify';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import {
  BuscarClientesParaCobrarEnCaja,
  ListarPagosDelTurno,
  ObtenerOpcionesDePagoEnCaja,
  ObtenerRecibosDelPago,
} from '../aplicacion/casos-uso/pagos-en-caja/consultar-pagos-en-caja.js';
import { ObtenerDeudaDelCliente } from '../aplicacion/casos-uso/pagos-en-caja/obtener-deuda-del-cliente.js';
import { RegistrarLimiteDeConsultasSuperado } from '../aplicacion/casos-uso/pagos-en-caja/registrar-limite-de-consultas.js';
import { RegistrarPagoEnCaja } from '../aplicacion/casos-uso/pagos-en-caja/registrar-pago-en-caja.js';
import { PagosEnCajaControlador } from '../http/pagos-en-caja.controlador.js';
import { rutasDePagosEnCaja } from '../http/pagos-en-caja.rutas.js';
import {
  ConfiguracionDeCobrosEnElSistema,
  EntornoDelCobroEnElSistema,
} from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { CatalogoDeCajaDrizzle } from '../infraestructura/persistencia/catalogo-de-caja.drizzle.js';
import { ClasesDeFormasDrizzle } from '../infraestructura/persistencia/clases-de-formas.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { ConsultasDePagosEnCajaDrizzle } from '../infraestructura/persistencia/consultas-de-pagos-en-caja.drizzle.js';
import { DeudaPorClaseDrizzle } from '../infraestructura/persistencia/deuda-por-clase.drizzle.js';
import { NumeradorDeRecibosDrizzle } from '../infraestructura/persistencia/numerador-de-recibos.drizzle.js';
import { RepositorioDeCobrosDrizzle } from '../infraestructura/persistencia/repositorio-de-cobros.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { RepositorioDeMovimientosDrizzle } from '../infraestructura/persistencia/repositorio-de-movimientos.drizzle.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { PartidasDelTurnoDrizzle } from '../infraestructura/persistencia/partidas-del-turno.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { ObtenerCreditoDelCliente } from '../aplicacion/casos-uso/pagos-en-caja/obtener-credito-del-cliente.js';
import { AnularRecibo } from '../aplicacion/casos-uso/recibos/anular-recibo.js';
import { ObtenerDatosParaAnularRecibo } from '../aplicacion/casos-uso/recibos/obtener-datos-para-anular-recibo.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { AnulacionDeCobrosDrizzle } from '../infraestructura/persistencia/anulacion-de-cobros.drizzle.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { piezasParaDeshacerCobros } from './deshacer-cobro.js';
import { guardiaDeFunciones } from './funciones.js';

function dependenciasDeRegistrar(lecturas: ConsultasDeCobrosDrizzle, pagos: ConsultasDePagosEnCajaDrizzle) {
  const { publicadorDeEventos, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    reloj,
    correlativos,
    lecturas,
    pagos,
    turnos: new RepositorioDeTurnosDrizzle(),
    movimientos: new RepositorioDeMovimientosDrizzle(),
    catalogo: new CatalogoDeCajaDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    cobros: new RepositorioDeCobrosDrizzle(),
    numerador: new NumeradorDeRecibosDrizzle(correlativos),
    deudas: new DeudaPorClaseDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    entorno: new EntornoDelCobroEnElSistema(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
    cargaInicial: new CargaInicialEnMediador(),
  };
}

/** Lo que hace falta para gastar la autorización de una segunda persona. */
function dependenciasDeAutorizar() {
  return {
    autorizaciones: new AutorizacionesDeCajaDrizzle(),
    autorizantes: new ConsultasDeAutorizantesDrizzle(),
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    cajas: new RepositorioDeCajasDrizzle(),
    permisosDeUsuario,
  };
}

function dependenciasDeAnular() {
  const { publicadorDeEventos, reloj, correlativos, auditoria } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    auditoria,
    reloj,
    correlativos,
    publicadorEventos: publicadorDeEventos,
    recibos: new AnulacionDeCobrosDrizzle(),
    deshacer: piezasParaDeshacerCobros(),
    movimientos: new RepositorioDeMovimientosDrizzle(),
    catalogo: new CatalogoDeCajaDrizzle(),
    turnos: new RepositorioDeTurnosDrizzle(),
    partidas: new PartidasDelTurnoDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    ...dependenciasDeAutorizar(),
  };
}

function registroDelLimiteSuperado(): RegistrarLimiteDeConsultasSuperado {
  return new RegistrarLimiteDeConsultasSuperado({
    guardia: guardiaDeFunciones(),
    auditoria: dependenciasCompartidas().auditoria,
    ahora: Date.now,
  });
}

/** Anular un recibo y lo que la pantalla necesita saber antes. */
function casosDeAnulacion() {
  const dependencias = dependenciasDeAnular();
  const paraVender = new ConsultasParaVenderDrizzle();
  return {
    anular: new AnularRecibo(dependencias),
    paraAnular: new ObtenerDatosParaAnularRecibo({
      ...dependencias,
      turnoAbierto: (cajaId) => paraVender.turnoAbierto(cajaId),
      responsableDe: async (turnoId) => {
        const turno = await new ConsultasDeTurnosDrizzle().obtener(turnoId);
        return { id: turno.responsableId, nombre: turno.responsable };
      },
    }),
  };
}

/** El crédito del cliente, lo que el mostrador ve antes de fiar. */
function casoDeCredito(
  paraLeer: Omit<ConstructorParameters<typeof ObtenerCreditoDelCliente>[0], 'condiciones' | 'recibos'>,
) {
  return new ObtenerCreditoDelCliente({
    ...paraLeer,
    condiciones: new CondicionesDeClientesDrizzle(),
    recibos: new SaldosDeCobrosDrizzle(),
  });
}

/** Raíz de composición del pago en caja: registrarlo, sus recibos y lo mínimo que el cajero consulta. */
export function rutasDePagosEnCajaComponidas(): FastifyPluginAsync {
  const lecturas = new ConsultasDeCobrosDrizzle();
  const pagos = new ConsultasDePagosEnCajaDrizzle();
  const paraLeer = {
    guardia: guardiaDeFunciones(),
    pagos,
    lecturas,
    saldos: new SaldosAlCorteDrizzle(),
    reloj: dependenciasCompartidas().reloj,
    formas: new ClasesDeFormasDrizzle(),
  };
  return rutasDePagosEnCaja({
    alPasarse: registroDelLimiteSuperado(),
    controlador: new PagosEnCajaControlador({
      registrar: new RegistrarPagoEnCaja(dependenciasDeRegistrar(lecturas, pagos)),
      opciones: new ObtenerOpcionesDePagoEnCaja(paraLeer),
      clientes: new BuscarClientesParaCobrarEnCaja(paraLeer),
      deuda: new ObtenerDeudaDelCliente(paraLeer),
      delTurno: new ListarPagosDelTurno(paraLeer),
      recibos: new ObtenerRecibosDelPago(paraLeer),
      ...casosDeAnulacion(),
      credito: casoDeCredito(paraLeer),
    }),
  });
}
