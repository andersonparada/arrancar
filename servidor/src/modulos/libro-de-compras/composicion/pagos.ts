import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { AclararPago } from '../aplicacion/casos-uso/pagos/aclarar-pago.js';
import { ConsultarOpcionesDePago } from '../aplicacion/casos-uso/pagos/consultar-opciones-de-pago.js';
import { ExportarComprasPagadas } from '../aplicacion/casos-uso/pagos/exportar-compras-pagadas.js';
import { crearLibroDeExcel } from '../../core/intercambio/contexto.js';
import { MovimientosDisponiblesDrizzle } from '../infraestructura/persistencia/movimientos-disponibles.drizzle.js';
import { AnotadorDePagos } from '../aplicacion/casos-uso/pagos/anotador-de-pagos.js';
import { BancarizacionDelPago } from '../aplicacion/casos-uso/pagos/bancarizacion-del-pago.js';
import { ConsultarPagos } from '../aplicacion/casos-uso/pagos/consultar-pagos.js';
import { CorregirPago } from '../aplicacion/casos-uso/pagos/corregir-pago.js';
import { ListarComprasPagadas } from '../aplicacion/casos-uso/pagos/listar-compras-pagadas.js';
import { MovimientoDelPago } from '../aplicacion/casos-uso/pagos/movimiento-del-pago.js';
import { PagarDocumento } from '../aplicacion/casos-uso/pagos/pagar-documento.js';
import { PagosDelDocumento } from '../aplicacion/casos-uso/pagos/pagos-del-documento.js';
import { QuitadorDePagos } from '../aplicacion/casos-uso/pagos/quitador-de-pagos.js';
import { QuitarPago } from '../aplicacion/casos-uso/pagos/quitar-pago.js';
import { ResponderSaldosDeComprasPagadas } from '../aplicacion/casos-uso/pagos/responder-saldos-de-proveedores.js';
import { ResponderPagadoEnComprasPagadas } from '../aplicacion/casos-uso/pagos/responder-pagado-al-proveedor.js';
import { PagosControlador } from '../http/pagos.controlador.js';
import { rutasDePagos } from '../http/pagos.rutas.js';
import {
  BloqueoDeBancarizacionDrizzle,
  PagadoAlProveedorEnMediador,
  UmbralDeBancarizacionEnConfiguracion,
} from '../infraestructura/bancarizacion-compartida.js';
import { responderAlCierre } from '../infraestructura/cierre-de-compras-pagadas.js';
import { responderALosVecinosDeBancos } from '../infraestructura/pagos-ante-bancos.js';
import { DatosDeLaEmpresaEnMediador } from '../infraestructura/vecinos-en-mediador.js';
import { ComprasPagadasDelMesDrizzle } from '../infraestructura/persistencia/compras-pagadas-del-mes.drizzle.js';
import { EfectosFiscalesDeDocumentosDrizzle } from '../infraestructura/persistencia/efectos-fiscales-de-documentos.drizzle.js';
import { ListaDeComprasPagadasDrizzle } from '../infraestructura/persistencia/lista-de-compras-pagadas.drizzle.js';
import { MovimientosParaPagarDrizzle } from '../infraestructura/persistencia/movimientos-para-pagar.drizzle.js';
import { RepositorioDeDatosFiscalesDeEmpresaDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-fiscales-de-empresa.drizzle.js';
import {
  DineroGuardadoEnMediador,
  PermisosDelOperadorEnCuenta,
} from '../infraestructura/dinero-guardado-en-mediador.js';
import { InicioDeLaContabilidadEnMediador } from '../infraestructura/inicio-de-la-contabilidad-en-mediador.js';
import { EfectivoDelPago } from '../aplicacion/casos-uso/pagos/efectivo-del-pago.js';
import { RepositorioDePagosDrizzle } from '../infraestructura/persistencia/repositorio-de-pagos.drizzle.js';
import { ComprasPagadasEnConfiguracion } from '../infraestructura/compras-pagadas-en-configuracion.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { SaldosDeComprasPagadasDrizzle } from '../infraestructura/persistencia/saldos-de-compras-pagadas.drizzle.js';

export const modulosDelPago = {
  async activos(empresa: ContextoEmpresa) {
    const activos = await new ModulosActivosDeLaCuentaEnRegistro().activosPara(empresa.cuentaId);
    return {
      bancos: activos.has('bancos'),
      ventas: activos.has('cuentas-por-cobrar'),
      cuentasPorPagar:
        activos.has('cuentas-por-pagar') && !(await new ComprasPagadasEnConfiguracion().activas(empresa)),
    };
  },
};

const bancarizacion = () =>
  new BancarizacionDelPago({
    bloqueo: new BloqueoDeBancarizacionDrizzle(),
    umbral: new UmbralDeBancarizacionEnConfiguracion(),
    pagado: new PagadoAlProveedorEnMediador(),
    efectos: new EfectosFiscalesDeDocumentosDrizzle(),
  });

/** Lo que anota, quita y consulta pagos; también lo usan el registro y las bajas de documentos. */
export function piezasDePagos() {
  const { unidadDeTrabajo, publicadorDeEventos, auditoria, reloj } = dependenciasCompartidas();
  const comunes = { unidadDeTrabajo, auditoria, reloj, publicadorEventos: publicadorDeEventos };
  const pagos = new RepositorioDePagosDrizzle();
  const dinero = new DineroGuardadoEnMediador();
  const permisos = new PermisosDelOperadorEnCuenta();
  const efectivo = new EfectivoDelPago({
    ...{ dinero, permisos, modulosDelPago },
    empresa: new DatosDeLaEmpresaEnMediador(),
    contabilidad: new InicioDeLaContabilidadEnMediador(),
  });
  const anotador = new AnotadorDePagos({
    ...comunes,
    ...{ pagos, modulosDelPago, efectivo, permisos },
    movimiento: new MovimientoDelPago({ movimientos: new MovimientosParaPagarDrizzle(), modulosDelPago }),
    bancarizacion: bancarizacion(),
    datosFiscalesDeEmpresa: new RepositorioDeDatosFiscalesDeEmpresaDrizzle(),
  });
  const quitador = new QuitadorDePagos({ ...comunes, pagos, efectivo });
  return { ...comunes, pagos, anotador, quitador, efectivo, dinero, permisos };
}

export const pagosDelDocumento = () => new PagosDelDocumento(piezasDePagos());

function responderSaldosAContabilidad(unidadDeTrabajo: UnidadDeTrabajo): void {
  const saldos = new ResponderSaldosDeComprasPagadas({
    unidadDeTrabajo,
    consulta: new SaldosDeComprasPagadasDrizzle(),
    empresa: new DatosDeLaEmpresaEnMediador(),
  });
  mediador.responder('libro-de-compras', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    saldos.ejecutar(operador, datos),
  );
}

export function rutasDePagosComponidas() {
  const piezas = piezasDePagos();
  const responder = new ResponderPagadoEnComprasPagadas({ consulta: new ComprasPagadasDelMesDrizzle() });
  mediador.responder('libro-de-compras', 'libro-de-compras.pagado_al_proveedor_en_el_mes', (datos) =>
    responder.ejecutar(datos),
  );
  responderALosVecinosDeBancos(piezas.unidadDeTrabajo);
  responderSaldosAContabilidad(piezas.unidadDeTrabajo);
  responderAlCierre(piezas.unidadDeTrabajo);
  return rutasDePagos(new PagosControlador(casosDeUsoDePagos(piezas)));
}

function casosDeUsoDePagos(piezas: ReturnType<typeof piezasDePagos>) {
  const disponibles = new MovimientosDisponiblesDrizzle();
  const listar = new ListarComprasPagadas({ ...piezas, consulta: new ListaDeComprasPagadasDrizzle() });
  return {
    consultar: new ConsultarPagos({ ...piezas, disponibles }),
    pagar: new PagarDocumento(piezas),
    aclarar: new AclararPago(piezas),
    corregir: new CorregirPago({ ...piezas, modulosDelPago }),
    quitar: new QuitarPago(piezas),
    listar,
    exportar: new ExportarComprasPagadas({ listar, excel: crearLibroDeExcel() }),
    opciones: new ConsultarOpcionesDePago({
      ...piezas,
      modulosDelPago,
      datosFiscalesDeEmpresa: new RepositorioDeDatosFiscalesDeEmpresaDrizzle(),
      disponibles,
    }),
  };
}
