import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { atenderElCambioDeCertificador } from './cambio-de-certificador.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PoliticaDeReinicioAnualEnConfiguracion } from '../../core/compartido/infraestructura/politica-de-reinicio-anual.configuracion.js';
import { ConfirmarAnulacionCertificada } from '../aplicacion/casos-uso/ventas/confirmar-anulacion-certificada.js';
import { AnularVenta } from '../aplicacion/casos-uso/ventas/anular-venta.js';
import type { DependenciasDeVentas } from '../aplicacion/apoyo/ventas/dependencias-de-ventas.js';
import { ObtenerExistenciasDelMostrador } from '../aplicacion/casos-uso/ventas/obtener-existencias-del-mostrador.js';
import { ControlDeExistenciasDrizzle } from '../infraestructura/persistencia/control-de-existencias.drizzle.js';
import { ListarVentas } from '../aplicacion/casos-uso/ventas/listar-ventas.js';
import { ObtenerVenta } from '../aplicacion/casos-uso/ventas/obtener-venta.js';
import { RegistrarVenta } from '../aplicacion/casos-uso/ventas/registrar-venta.js';
import { ObtenerTiposDeFacturaDeLaVenta } from '../aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.js';
import { RegistrarVentaConFactura } from '../aplicacion/casos-uso/ventas/registrar-venta-con-factura.js';
import { OrdenesDeFacturaEnMediador } from '../infraestructura/ordenes-de-facturas-en-mediador.js';
import { CertificacionesDeVentasDrizzle } from '../infraestructura/persistencia/certificaciones-de-ventas.drizzle.js';
import { FormasDeFacturaDrizzle } from '../infraestructura/persistencia/formas-de-factura.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SubirSoporteDeMerma } from '../aplicacion/casos-uso/ventas/subir-soporte-de-merma.js';
import { RegistrarVentaConCertificador } from '../aplicacion/casos-uso/ventas/registrar-venta-con-certificador.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  certificacionDeVentas,
  dependenciasConCertificador,
  dependenciasDeCorreccion,
  dependenciasDeSustituir,
  registroDeVentasCertificadas,
} from './certificacion-de-ventas.js';
import { lectorDeFacturaElectronica } from './factura-electronica.js';
import { CorregirFactura } from '../aplicacion/casos-uso/ventas/corregir-factura.js';
import { SustituirFactura } from '../aplicacion/casos-uso/ventas/sustituir-factura.js';
import { RECURSO_DE_LA_SOLICITUD } from '../aplicacion/apoyo/ventas/certificador/certificacion-de-la-venta.js';
import { VentasControlador } from '../http/ventas.controlador.js';
import { rutasVentas } from '../http/ventas.rutas.js';
import { rutasDeRechazadas } from '../http/ventas-rechazadas.rutas.js';
import { casosDeRechazada, dependenciasDeRechazada } from './rechazadas.js';
import { AvisosDeVentaEnMediador } from '../infraestructura/avisos-de-venta-en-mediador.js';
import { ModuloDeFacturasEnRegistro, ModulosDeLaVentaEnRegistro } from '../infraestructura/modulos-de-la-venta.js';
import { ProduccionEnMediador } from '../infraestructura/produccion-en-mediador.js';
import { OrdenesDeReclasificacionEnMediador } from '../infraestructura/ordenes-de-reclasificacion-en-mediador.js';
import { OrdenesDeVentaEnMediador } from '../infraestructura/ordenes-de-venta-en-mediador.js';
import { LecturasDeInventariosDrizzle } from '../infraestructura/persistencia/lecturas-de-inventarios.drizzle.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ControlesEnConfiguracion } from '../infraestructura/controles-en-configuracion.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeVentasDrizzle } from '../infraestructura/persistencia/consultas-de-ventas.drizzle.js';
import { ConsultasParaVenderDrizzle } from '../infraestructura/persistencia/consultas-para-vender.drizzle.js';
import { NumeracionesParaVenderDrizzle } from '../infraestructura/persistencia/numeraciones-para-vender.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from '../infraestructura/persistencia/consultas-de-autorizantes.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { RepositorioDeVentasDrizzle } from '../infraestructura/persistencia/repositorio-de-ventas.drizzle.js';
import { RepositorioFormasDrizzle } from '../infraestructura/persistencia/repositorio-formas.drizzle.js';
import { ListarPedidosPendientes } from '../aplicacion/casos-uso/ventas/listar-pedidos-pendientes.js';
import { EntregarVenta } from '../aplicacion/casos-uso/ventas/entregar-venta.js';
import { ObtenerRecibosDeVenta } from '../aplicacion/casos-uso/ventas/obtener-recibos-de-venta.js';
import {
  ConfiguracionDeCobrosEnElSistema,
  EntornoDelCobroEnElSistema,
} from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { ConsultasDePagosEnCajaDrizzle } from '../infraestructura/persistencia/consultas-de-pagos-en-caja.drizzle.js';
import { DeudaPorClaseDrizzle } from '../infraestructura/persistencia/deuda-por-clase.drizzle.js';
import { NumeradorDeRecibosDrizzle } from '../infraestructura/persistencia/numerador-de-recibos.drizzle.js';
import { RepositorioDePedidosDrizzle } from '../infraestructura/persistencia/repositorio-de-pedidos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { VentasEnCarteraDrizzle } from '../infraestructura/persistencia/ventas-en-cartera.drizzle.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';
import { ObtenerDatosParaAnularVenta } from '../aplicacion/casos-uso/ventas/obtener-datos-para-anular-venta.js';
import { piezasParaDeshacerCobros } from './deshacer-cobro.js';
import { RepositorioDeAjustesDeConteoDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes-de-conteo.drizzle.js';
import { dependenciasDeAnular } from './anulacion-de-ventas.js';
import { guardiaDeFunciones } from './funciones.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../aplicacion/apoyo/notas-de-venta/dependencias.js';
import { confirmacionDeNotasDeVenta } from './notas-de-venta.js';
import { RECURSO_DE_LA_NOTA } from '../aplicacion/apoyo/devoluciones-de-venta/certificada/dependencias.js';
import { confirmacionDeNotas } from './devoluciones-de-venta.js';
import { cobrosConReserva } from './intereses.js';

/** La cartera de clientes de las ventas al fiado, mixtas y de pedidos. */
function carteraDeVenta(correlativos: ReturnType<typeof dependenciasCompartidas>['correlativos']) {
  return {
    ventas: new VentasEnCarteraDrizzle(),
    deshacer: piezasParaDeshacerCobros(),
    condiciones: new CondicionesDeClientesDrizzle(),
    saldos: new SaldosAlCorteDrizzle(),
    plazo: new PlazoPorOmisionEnConfiguracion(),
    numerador: new NumeradorDeRecibosDrizzle(correlativos),
    cobros: cobrosConReserva(),
    deudas: new DeudaPorClaseDrizzle(),
    medios: new ConsultasDePagosEnCajaDrizzle(),
    lecturas: new ConsultasDeCobrosDrizzle(),
    configuracion: new ConfiguracionDeCobrosEnElSistema(),
    entorno: new EntornoDelCobroEnElSistema(),
  };
}

const dependenciasHaciaOtrosModulos = (correlativos: ReturnType<typeof dependenciasCompartidas>['correlativos']) => ({
  cartera: carteraDeVenta(correlativos),
  avisos: new AvisosDeVentaEnMediador(),
  ordenes: new OrdenesDeVentaEnMediador(dependenciasCompartidas().unidadDeTrabajo),
  inventarios: new LecturasDeInventariosDrizzle(),
  modulos: new ModulosDeLaVentaEnRegistro(),
  produccion: new ProduccionEnMediador(),
  reclasificacion: new OrdenesDeReclasificacionEnMediador(),
  cargaInicial: new CargaInicialEnMediador(),
});

/** Quién autoriza, quién usa la caja y lo que ya se explicó en un conteo. */
const dependenciasDeRevision = () => ({
  autorizaciones: new AutorizacionesDeCajaDrizzle(),
  autorizantes: new ConsultasDeAutorizantesDrizzle(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  ajustesDeConteo: new RepositorioDeAjustesDeConteoDrizzle(),
});

function dependenciasDeVentas(): DependenciasDeVentas {
  const guardia = guardiaDeFunciones();
  const { auditoria, publicadorDeEventos, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia,
    auditoria,
    publicadorDeEventos,
    reloj,
    ahora: () => new Date(),
    correlativos,
    reinicioAnual: new PoliticaDeReinicioAnualEnConfiguracion(),
    permisosDeUsuario,
    controles: new ControlesEnConfiguracion(),
    cajas: new RepositorioDeCajasDrizzle(),
    formas: new RepositorioFormasDrizzle(),
    ventas: new RepositorioDeVentasDrizzle(),
    consultas: new ConsultasDeVentasDrizzle(),
    paraVender: new ConsultasParaVenderDrizzle(),
    numeraciones: new NumeracionesParaVenderDrizzle(),
    ...dependenciasDeRevision(),
    ...dependenciasHaciaOtrosModulos(correlativos),
  };
}

const dependenciasConFactura = (dependencias: DependenciasDeVentas) => ({
  ...dependencias,
  certificaciones: new CertificacionesDeVentasDrizzle(),
  formasDeFactura: new FormasDeFacturaDrizzle(),
  facturas: new OrdenesDeFacturaEnMediador(),
  moduloDeFacturas: new ModuloDeFacturasEnRegistro(),
  documentosDeCartera: new RepositorioDeDocumentosDrizzle(),
});

/** La SAT rechazó lo que certificó una venta: su certificación queda marcada (FEL-C13). */
function atenderAceptacion(): void {
  const certificaciones = new CertificacionesDeVentasDrizzle();
  mediador.escuchar('cuentas-por-cobrar', 'facturacion-fel.aceptacion_resuelta', (aviso) =>
    aviso.recurso === RECURSO_DE_LA_SOLICITUD && aviso.aceptacion === 'rechazada'
      ? certificaciones.rechazarPorLaSat(aviso.solicitudId)
      : Promise.resolve(),
  );
}

function atenderLasCertificadas(dependencias: DependenciasDeVentas): void {
  atenderAceptacion();
  atenderElCambioDeCertificador();
  const registro = registroDeVentasCertificadas(dependencias);
  const anulacion = new ConfirmarAnulacionCertificada(dependenciasDeAnular(dependencias));
  const nota = confirmacionDeNotas();
  const notaDeVenta = confirmacionDeNotasDeVenta();
  mediador.escuchar('cuentas-por-cobrar', 'facturacion-fel.solicitud_resuelta', (aviso, operador) => {
    if (aviso.recurso === RECURSO_DE_LA_NOTA) return nota.ejecutar(operador, aviso);
    if (aviso.recurso === RECURSO_DE_NOTAS_DE_VENTA) return notaDeVenta.ejecutar(operador, aviso);
    return aviso.operacion === 'anular' ? anulacion.ejecutar(operador, aviso) : registro.ejecutar(operador, aviso);
  });
}

/** Volver a pedir la factura: la que no salió o la que la SAT rechazó. */
const casosDeReemision = (dependencias: DependenciasDeVentas) => ({
  corregirFactura: new CorregirFactura(dependenciasDeCorreccion(dependencias)),
  sustituirFactura: new SustituirFactura(dependenciasDeSustituir(dependencias)),
});

const conLasRechazadas =
  (ventas: FastifyPluginAsyncZod, dependencias: DependenciasDeVentas): FastifyPluginAsyncZod =>
  async (app) => {
    await app.register(ventas);
    await app.register(rutasDeRechazadas(casosDeRechazada(dependencias)));
  };

/** Raíz de composición de las ventas. */
export function rutasDeVentas() {
  const dependencias = dependenciasDeVentas();
  const conPedidos = { ...dependencias, pedidos: new RepositorioDePedidosDrizzle() };
  const casos = {
    pedidos: new ListarPedidosPendientes(conPedidos),
    registrar: new RegistrarVenta(dependencias),
    registrarConFactura: new RegistrarVentaConFactura(dependenciasConFactura(dependencias)),
    tiposDeFactura: new ObtenerTiposDeFacturaDeLaVenta(dependenciasConFactura(dependencias)),
    registrarConCertificador: new RegistrarVentaConCertificador(dependenciasConCertificador(dependencias)),
    ...casosDeReemision(dependencias),
    entregar: new EntregarVenta({ ...conPedidos, certificacion: certificacionDeVentas(dependencias) }),
    recibos: new ObtenerRecibosDeVenta(dependencias),
    anular: new AnularVenta({ ...dependenciasDeAnular(dependencias), rechazadas: dependenciasDeRechazada() }),
    paraAnular: new ObtenerDatosParaAnularVenta(dependenciasDeAnular(dependencias)),
    obtener: new ObtenerVenta({ ...dependencias, facturaElectronica: lectorDeFacturaElectronica() }),
    listar: new ListarVentas({ guardia: dependencias.guardia, lista: new ConsultasDeVentasDrizzle() }),
    existencias: new ObtenerExistenciasDelMostrador({ ...dependencias, control: new ControlDeExistenciasDrizzle() }),
    subirSoporte: new SubirSoporteDeMerma({
      guardia: dependencias.guardia,
      documentos: dependenciasCompartidas().documentos,
    }),
  };
  atenderLasCertificadas(dependencias);
  return conLasRechazadas(rutasVentas(new VentasControlador(casos)), dependencias);
}
