import type { AlmacenDeLotes } from '../../puertos/almacen-de-lotes.js';
import type { PoliticaDelDescarte } from '../../puertos/causa-propuesta-del-descarte.js';
import type { PoliticaDeNotaSinMarca } from '../../puertos/aviso-de-nota-sin-marca.js';
import type { ConsultasDeRecepciones } from '../../puertos/consultas-de-recepciones.js';
import type { ConsultasDeDescartadas } from '../../puertos/consultas-de-descartadas.js';
import type { ConsultasPorRecibir } from '../../puertos/consultas-por-recibir.js';
import type { LineasDeCompra } from '../../puertos/lineas-de-compra.js';
import type { NotasDeLaFactura } from '../../puertos/notas-de-la-factura.js';
import type { EntradasSinFactura, LigasPorFacturar } from '../../puertos/ligas-por-facturar.js';
import type { ConsultasDeSaldosIniciales } from '../../puertos/consultas-de-saldos-iniciales.js';
import type { ConsultasDeSaldosParaNotas } from '../../puertos/consultas-de-saldos-para-notas.js';
import type { MarcaDeInventarioEnElLibro } from '../../puertos/marca-de-inventario-en-el-libro.js';
import type { RepositorioDeRestos } from '../../puertos/repositorio-de-restos.js';
import type { RepositorioDeDescartes } from '../../puertos/repositorio-de-descartes.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';

/** Lo que usan los casos de uso de la bandeja «Por recibir», las recepciones, devoluciones, rebajas y descartes. */
export interface DependenciasDeRecepciones extends DependenciasDelKardex {
  lineas: LineasDeCompra;
  /** Lo que «Me llegó» ligó a facturas: sus ajustes solo se deshacen desligando. */
  ligas: Pick<LigasPorFacturar, 'esDocumentoDeAjuste'>;
  /** Para avisar al recibir lo que quizá ya se anotó sin factura. */
  sinFactura: EntradasSinFactura;
  recepciones: ConsultasDeRecepciones;
  saldosParaNotas: ConsultasDeSaldosParaNotas;
  porRecibir: ConsultasPorRecibir;
  descartes: RepositorioDeDescartes;
  restos: RepositorioDeRestos;
  descartadas: ConsultasDeDescartadas;
  marcas: MarcaDeInventarioEnElLibro;
  lotes: AlmacenDeLotes;
  avisoDeNota: PoliticaDeNotaSinMarca;
  politicaDelDescarte: PoliticaDelDescarte;
  notas: NotasDeLaFactura;
  saldosIniciales: Pick<ConsultasDeSaldosIniciales, 'haySaldosIniciales'>;
}
