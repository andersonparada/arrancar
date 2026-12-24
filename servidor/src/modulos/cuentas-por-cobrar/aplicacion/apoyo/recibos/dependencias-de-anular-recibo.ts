import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { PiezasParaAnularUnRecibo } from '../cobros/anular-un-recibo.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type {
  CatalogoDeCaja,
  PartidasDelTurno,
  RepositorioDeMovimientos,
} from '../../puertos/puertos-de-movimientos.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { RecibosDelPago } from '../../puertos/puertos-de-venta-en-cartera.js';
import type { DependenciasDeAutorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';

export interface DependenciasDeAnularRecibo extends DependenciasDeAutorizarAnulacion {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorEventos: PublicadorEventos;
  recibos: RecibosDelPago;
  deshacer: PiezasParaAnularUnRecibo;
  movimientos: RepositorioDeMovimientos;
  catalogo: CatalogoDeCaja;
  turnos: RepositorioDeTurnos;
  cajas: RepositorioDeCajas;
  /** Lo que entra y sale del turno, para saber si alcanza el efectivo. */
  partidas: PartidasDelTurno;
  cargaInicial: CargaInicial;
}
