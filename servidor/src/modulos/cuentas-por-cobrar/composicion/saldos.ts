import type { FastifyPluginAsync } from 'fastify';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/bancos.contratos.js';
import { AnularAjuste } from '../aplicacion/casos-uso/ajustes/anular-ajuste.js';
import { ListarAjustesDeDocumento } from '../aplicacion/casos-uso/ajustes/listar-ajustes.js';
import { RegistrarAjuste } from '../aplicacion/casos-uso/ajustes/registrar-ajuste.js';
import { AnularCobro } from '../aplicacion/casos-uso/cobros/anular-cobro.js';
import { AplicarSaldoAFavor } from '../aplicacion/casos-uso/saldo-a-favor/aplicar-saldo-a-favor.js';
import { CruzarSaldo } from '../aplicacion/casos-uso/saldo-a-favor/cruzar-saldo.js';
import { ObtenerSaldoAFavor } from '../aplicacion/casos-uso/saldo-a-favor/obtener-saldo-a-favor.js';
import { QuitarAplicacionDeCobro } from '../aplicacion/casos-uso/saldo-a-favor/quitar-aplicacion-de-cobro.js';
import { AjustesControlador } from '../http/ajustes.controlador.js';
import { rutasDeAjustes } from '../http/ajustes.rutas.js';
import { SaldosAFavorControlador } from '../http/saldos-a-favor.controlador.js';
import { rutasDeSaldosAFavor } from '../http/saldos-a-favor.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { ConfiguracionDeCobrosEnElSistema } from '../infraestructura/entorno-y-configuracion-del-cobro.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { RetencionesDelLibroEnMediador } from '../infraestructura/ordenes-de-cobros-en-mediador.js';
import { OrdenesDeDevolucionAlBancoEnMediador } from '../infraestructura/ordenes-de-devoluciones-en-mediador.js';
import { NotasDeBancosDrizzle } from '../infraestructura/persistencia/notas-de-bancos.drizzle.js';
import { AnulacionDeCobrosDrizzle } from '../infraestructura/persistencia/anulacion-de-cobros.drizzle.js';
import { AutorizacionesDeOperacionDrizzle } from '../infraestructura/persistencia/autorizaciones-de-operacion.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { LiberacionesDeSaldoDrizzle } from '../infraestructura/persistencia/liberaciones-de-saldo.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeCrucesDrizzle } from '../infraestructura/persistencia/repositorio-de-cruces.drizzle.js';
import { RepositorioDeDevolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-devoluciones.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Lo que comparten el saldo a favor, los ajustes y la anulación de un cobro. */
function piezasComunes() {
  const { publicadorDeEventos, auditoria, reloj, correlativos } = dependenciasCompartidas();
  return {
    guardia: guardiaDeFunciones(),
    publicadorEventos: publicadorDeEventos,
    auditoria,
    reloj,
    correlativos,
    documentos: new RepositorioDeDocumentosDrizzle(),
    consultas: new ConsultasDeDocumentosDrizzle(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    libro: new LibroDeVentasEnMediador(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    cruces: new RepositorioDeCrucesDrizzle(),
    saldos: new SaldosDeCobrosDrizzle(),
    liberaciones: new LiberacionesDeSaldoDrizzle(),
    lecturas: new ConsultasDeCobrosDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    cabida: new CabidaDeMovimientosDrizzle(),
  };
}

function rutasDelSaldoAFavor(comunes: ReturnType<typeof piezasComunes>): FastifyPluginAsync {
  const anular = new AnularCobro({
    ...comunes,
    anulaciones: new AnulacionDeCobrosDrizzle(),
    cuentasDeBancos: new NotasDeBancosDrizzle(),
    devoluciones: new RepositorioDeDevolucionesDrizzle(),
    retenciones: new RetencionesDelLibroEnMediador(),
    banco: new OrdenesDeDevolucionAlBancoEnMediador(),
    autorizaciones: new AutorizacionesDeOperacionDrizzle(),
  });
  return rutasDeSaldosAFavor(
    new SaldosAFavorControlador({
      ver: new ObtenerSaldoAFavor({ ...comunes, documentos: new SaldosAlCorteDrizzle() }),
      aplicar: new AplicarSaldoAFavor(comunes),
      quitar: new QuitarAplicacionDeCobro(comunes),
      cruzar: new CruzarSaldo(comunes),
      anular,
    }),
  );
}

/**
 * Raíz de composición del saldo a favor (ver, aplicar, cruzar, quitar), de la anulación de cobros y de las diferencias
 * menores.
 */
export function rutasDeSaldosComponidas(): FastifyPluginAsync[] {
  const comunes = piezasComunes();
  const deAjustes = { ...comunes, tope: new ConfiguracionDeCobrosEnElSistema() };
  const ajustes = rutasDeAjustes(
    new AjustesControlador({
      listar: new ListarAjustesDeDocumento(deAjustes),
      registrar: new RegistrarAjuste(deAjustes),
      anular: new AnularAjuste(deAjustes),
    }),
  );
  return [rutasDelSaldoAFavor(comunes), ajustes];
}
