import type { FastifyPluginAsync } from 'fastify';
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
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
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

function registroDelLimiteSuperado(): RegistrarLimiteDeConsultasSuperado {
  return new RegistrarLimiteDeConsultasSuperado({
    guardia: guardiaDeFunciones(),
    auditoria: dependenciasCompartidas().auditoria,
    ahora: Date.now,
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
    }),
  });
}
