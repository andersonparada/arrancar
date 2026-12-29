import '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularDocumento, type GuardiaDeAnulacion } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { DependenciasDeRecepciones } from '../aplicacion/casos-uso/recepciones/dependencias-de-recepciones.js';
import { DescartarResto } from '../aplicacion/casos-uso/recepciones/descartar-resto.js';
import { DevolverResto } from '../aplicacion/casos-uso/recepciones/devolver-resto.js';
import { ListarSaldosParaLaNota } from '../aplicacion/casos-uso/recepciones/listar-saldos-para-la-nota.js';
import { VerOpcionesDeLaLinea } from '../aplicacion/casos-uso/recepciones/opciones-de-la-linea.js';
import { DescartarLinea } from '../aplicacion/casos-uso/recepciones/descartar-linea.js';
import { DevolverLineaALaBandeja } from '../aplicacion/casos-uso/recepciones/devolver-linea-a-la-bandeja.js';
import { ListarDescartadas } from '../aplicacion/casos-uso/recepciones/listar-descartadas.js';
import { ListarPorRecibir } from '../aplicacion/casos-uso/recepciones/listar-por-recibir.js';
import { ListarRecepcionesDeUnaFactura } from '../aplicacion/casos-uso/recepciones/listar-recepciones-de-una-factura.js';
import { RechazarDocumentoConRecepciones } from '../aplicacion/casos-uso/recepciones/rechazar-documento-con-recepciones.js';
import { RecibirLineas } from '../aplicacion/casos-uso/recepciones/recibir-lineas.js';
import { RegistrarDevolucionAProveedor } from '../aplicacion/casos-uso/recepciones/registrar-devolucion.js';
import { RegistrarRebajaDeCosto } from '../aplicacion/casos-uso/recepciones/registrar-rebaja.js';
import '../../core/contratos/libro-de-compras-inventario.contratos.js';
import { QuitarRespaldo } from '../aplicacion/casos-uso/recepciones/quitar-respaldo.js';
import { RespaldarRecibo } from '../aplicacion/casos-uso/recepciones/respaldar-recibo.js';
import { AjusteDeUnaLiga } from '../dominio/errores-de-ligas.js';
import { rebajaDeUnaFactura } from '../dominio/errores-de-respaldo.js';
import { RecepcionConDocumentosPosteriores } from '../dominio/errores-de-recepcion.js';
import { RecepcionesControlador } from '../http/recepciones.controlador.js';
import { rutasRecepciones } from '../http/recepciones.rutas.js';
import { AvisoDeNotaSinMarcaEnConfiguracion } from '../infraestructura/aviso-de-nota-sin-marca-en-configuracion.js';
import { MarcaDeInventarioEnMediador } from '../infraestructura/marca-de-inventario-en-mediador.js';
import { AlmacenDeLotesDrizzle } from '../infraestructura/persistencia/almacen-de-lotes.drizzle.js';
import { ConsultasDeSaldosParaNotasDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-para-notas.drizzle.js';
import { ConsultasDeSaldosInicialesDrizzle } from '../infraestructura/persistencia/consultas-de-saldos-iniciales.drizzle.js';
import { NotasDeLaFacturaDrizzle } from '../infraestructura/persistencia/notas-de-la-factura.drizzle.js';
import { PoliticaDelDescarteEnConfiguracion } from '../infraestructura/politica-del-descarte-en-configuracion.js';
import { ConsultasDeDescartadasDrizzle } from '../infraestructura/persistencia/consultas-de-descartadas.drizzle.js';
import { ConsultasDeRecepcionesDrizzle } from '../infraestructura/persistencia/consultas-de-recepciones.drizzle.js';
import { ConsultasPorRecibirDrizzle } from '../infraestructura/persistencia/consultas-por-recibir.drizzle.js';
import { EntradasSinFacturaDrizzle } from '../infraestructura/persistencia/entradas-sin-factura.drizzle.js';
import { LigasPorFacturarDrizzle } from '../infraestructura/persistencia/ligas-por-facturar.drizzle.js';
import { LineasDeCompraDrizzle } from '../infraestructura/persistencia/lineas-de-compra.drizzle.js';
import { RepositorioDeDescartesDrizzle } from '../infraestructura/persistencia/repositorio-de-descartes.drizzle.js';
import { RepositorioDeRestosDrizzle } from '../infraestructura/persistencia/repositorio-de-restos.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';

export function dependenciasDeRecepciones(): DependenciasDeRecepciones {
  return {
    ...dependenciasDelKardex(),
    lineas: new LineasDeCompraDrizzle(),
    recepciones: new ConsultasDeRecepcionesDrizzle(),
    saldosParaNotas: new ConsultasDeSaldosParaNotasDrizzle(),
    porRecibir: new ConsultasPorRecibirDrizzle(),
    descartes: new RepositorioDeDescartesDrizzle(),
    restos: new RepositorioDeRestosDrizzle(),
    descartadas: new ConsultasDeDescartadasDrizzle(),
    marcas: new MarcaDeInventarioEnMediador(),
    lotes: new AlmacenDeLotesDrizzle(),
    avisoDeNota: new AvisoDeNotaSinMarcaEnConfiguracion(),
    politicaDelDescarte: new PoliticaDelDescarteEnConfiguracion(),
    notas: new NotasDeLaFacturaDrizzle(),
    saldosIniciales: new ConsultasDeSaldosInicialesDrizzle(),
    ligas: new LigasPorFacturarDrizzle(),
    sinFactura: new EntradasSinFacturaDrizzle(),
  };
}

/** Una recepción con devoluciones o rebajas vigentes no se anula: primero se anulan ellas. */
const sinDocumentosPosteriores =
  ({ recepciones }: DependenciasDeRecepciones): GuardiaDeAnulacion =>
  async (documento) => {
    const numeros = await recepciones.documentosQueDependenDe(documento.id);
    if (numeros.length > 0) throw new RecepcionConDocumentosPosteriores(numeros);
  };

/** Lo que nunca llegó (INV-5f). */
const casosDeRestos = (dependencias: DependenciasDeRecepciones) => ({
  opciones: new VerOpcionesDeLaLinea(dependencias),
  saldosDeLaNota: new ListarSaldosParaLaNota(dependencias),
  descartarResto: new DescartarResto(dependencias),
  devolverResto: new DevolverResto(dependencias),
});

/** Los avisos del libro antes de anular o eliminar un documento. */
function escucharAlLibro(dependencias: DependenciasDeRecepciones): void {
  const rechazar = new RechazarDocumentoConRecepciones(dependencias);
  mediador.escuchar('inventarios', 'libro-de-compras.documento_por_anular', (aviso, operador) =>
    rechazar.ejecutar(operador, aviso),
  );
  mediador.escuchar('inventarios', 'libro-de-compras.documento_por_eliminar', (aviso, operador) =>
    rechazar.ejecutar(operador, aviso),
  );
}

/** La factura que llega después de un recibo (FAC-LLEGA): rebaja el costo y, al anularla, lo devuelve. */
function atenderRespaldos(dependencias: DependenciasDeRecepciones): void {
  const respaldar = new RespaldarRecibo(dependencias);
  const quitar = new QuitarRespaldo(dependencias);
  mediador.atender('inventarios', 'inventarios.respaldar_recibo', (datos, operador) =>
    respaldar.ejecutar(operador, datos),
  );
  mediador.escuchar('inventarios', 'libro-de-compras.respaldo_por_quitar', (aviso, operador) =>
    quitar.ejecutar(operador, aviso),
  );
}

/** Una rebaja que hizo la factura de un recibo solo se deshace anulando esa factura; la de una liga, desligando. */
const sinSerDeUnRecibo =
  ({ recepciones, lineas, ligas }: DependenciasDeRecepciones): GuardiaDeAnulacion =>
  async (documento) => {
    if (await ligas.esDocumentoDeAjuste(documento.id)) throw new AjusteDeUnaLiga();
    if (!documento.documentoDeCompraId) return;
    const deLaCompra = await lineas.buscar(await recepciones.lineasMarcadas(documento.documentoDeCompraId));
    if (deLaCompra.some((linea) => linea.tipoDeDocumento === 'recibo')) throw rebajaDeUnaFactura();
  };

/**
 * Raíz de composición de la bandeja «Por recibir», las recepciones, devoluciones y rebajas: sus rutas y los avisos del
 * libro. Inventarios escucha `documento_por_anular` y `documento_por_eliminar` (llegan a todos los módulos, no solo al
 * destino del documento) y los rechaza si el documento tiene movimientos vigentes (R-1); con el módulo inactivo el
 * mediador no lo llama.
 */
export function rutasDeRecepciones() {
  const dependencias = dependenciasDeRecepciones();
  escucharAlLibro(dependencias);
  atenderRespaldos(dependencias);
  return rutasRecepciones(
    new RecepcionesControlador({
      listar: new ListarPorRecibir(dependencias),
      listarDescartadas: new ListarDescartadas(dependencias),
      listarDeUnaFactura: new ListarRecepcionesDeUnaFactura(dependencias),
      recibir: new RecibirLineas(dependencias),
      devolver: new RegistrarDevolucionAProveedor(dependencias),
      rebajar: new RegistrarRebajaDeCosto(dependencias),
      descartar: new DescartarLinea(dependencias),
      devolverALaBandeja: new DevolverLineaALaBandeja(dependencias),
      ...casosDeRestos(dependencias),
      anularRecepcion: new AnularDocumento(dependencias, 'recepcion_de_compra', sinDocumentosPosteriores(dependencias)),
      anularDevolucion: new AnularDocumento(dependencias, 'devolucion_a_proveedor'),
      anularRebaja: new AnularDocumento(dependencias, 'rebaja_de_costo', sinSerDeUnRecibo(dependencias)),
    }),
  );
}
