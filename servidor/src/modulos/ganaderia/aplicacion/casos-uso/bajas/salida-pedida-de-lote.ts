import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosFiscalesDeBaja } from '../../../dominio/avisos-fiscales-de-baja.js';
import type { Baja } from '../../../dominio/baja.js';
import { MovimientoInvalido } from '../../../dominio/errores-de-movimientos.js';
import { AnimalEnRetiro, DevolucionSoloDeGanadoAjeno } from '../../../dominio/errores-de-salidas.js';
import type { Lote } from '../../../dominio/lote.js';
import { exigirSalidaSinAplicacionPosterior } from '../../../dominio/pasos-y-retiros.js';
import { exigirSaldoPara } from '../../../dominio/saldo-diario.js';
import { exigirDesdeElUltimoTraslado } from '../../../dominio/traslados-de-lote.js';
import { soporteDeBaja } from '../../../dominio/soporte-de-baja.js';
import { TIPOS_CON_RETIRO_DE_CARNE } from '../../../dominio/tipos-de-salida.js';
import type { AvisoDeSalida } from '../../dto/compra.dto.js';
import { exigirCategoria, lotesBloqueados, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { AutorizadorDeRetiroDeCarne, type AutorizacionDeRetiroDeCarne } from './autorizador-de-retiro-de-carne.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';
import { SalidasDeLote, type SalidaDeCabezas } from './salidas-de-lote.js';

/** Lo que se pide para sacar cabezas de un lote, sea una venta o cualquier otra baja. */
export type CabezasPedidas = Omit<SalidaDeCabezas, 'lote' | 'renglon' | 'retiroForzado'> & {
  loteId: string;
  /** La línea de la captura, cuando una venta saca de varios lotes con la misma clave. */
  renglon?: number;
  forzarRetiro: { motivo: string } | null;
};

export interface CabezasSacadas {
  baja: Baja;
  avisos: AvisoDeSalida[];
}

/**
 * Saca cabezas de un lote como lo pide una baja o una venta: bloquea el lote y revisa su saldo y su retiro de carne.
 * Corre dentro de la unidad de trabajo del llamador, que ya revisó el cierre y la fecha futura.
 */
export class SalidaPedidaDeLote {
  private readonly salidas: SalidasDeLote;
  private readonly retiro: AutorizadorDeRetiroDeCarne;

  constructor(private readonly dependencias: DependenciasDeBajas) {
    this.salidas = new SalidasDeLote(dependencias);
    this.retiro = new AutorizadorDeRetiroDeCarne(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, MovimientoInvalido o SaldoDeLoteInsuficiente.
   * @throws AnteriorAUnTraslado o SalidaAntesDeUnaAplicacion si la fecha atrasada no cuadra con lo ya anotado.
   * @throws DevolucionSoloDeGanadoAjeno, AnimalEnRetiro, MotivoMuyCorto o AccesoDenegado.
   */
  async registrar(operador: Operador, pedido: CabezasPedidas): Promise<CabezasSacadas> {
    const { loteId, forzarRetiro, ...salida } = pedido;
    const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
    await this.exigirQuePuedaSalir(lote!, pedido);
    const autorizacion = await this.revisarRetiro(operador, lote!, pedido);
    const baja = await this.salidas.registrar(operador, {
      ...salida,
      lote: lote!,
      renglon: salida.renglon ?? 1,
      retiroForzado: autorizacion !== null,
    });
    if (autorizacion)
      await this.retiro.registrar(operador, autorizacion, { bajaId: baja.id.valor, loteId, tipo: pedido.tipo });
    return { baja, avisos: await this.avisos(operador, pedido) };
  }

  private async exigirQuePuedaSalir(lote: Lote, pedido: CabezasPedidas): Promise<void> {
    const { fecha, categoria, cabezas, tipo } = pedido;
    const { fechaDeInicio, propiedad } = lote.instantanea();
    lote.exigirAbierto();
    if (fecha < fechaDeInicio) throw new MovimientoInvalido('La fecha no puede ser anterior al inicio del lote.');
    exigirCategoria(lote, categoria);
    if (tipo === 'devolucion_al_propietario' && propiedad !== 'de_tercero')
      throw new DevolucionSoloDeGanadoAjeno('Solo se devuelve al propietario el ganado que no es de la empresa.');
    const libro = vigentes(await this.dependencias.movimientos.delLote(lote.id.valor));
    exigirDesdeElUltimoTraslado(libro, fecha);
    exigirSaldoPara(libro, { fecha, categoria, cabezas, tipo: 'baja' });
    if (!TIPOS_CON_RETIRO_DE_CARNE.includes(tipo)) return;
    const posteriores = await this.dependencias.retiros.tratamientosPosteriores(lote.id.valor, fecha);
    exigirSalidaSinAplicacionPosterior(libro, posteriores, { fecha, cabezas });
  }

  private async revisarRetiro(
    operador: Operador,
    lote: Lote,
    { fecha, tipo, forzarRetiro }: CabezasPedidas,
  ): Promise<AutorizacionDeRetiroDeCarne | null> {
    if (!TIPOS_CON_RETIRO_DE_CARNE.includes(tipo)) return null;
    const retiro = await this.dependencias.retiros.deCarne(lote.id.valor, fecha);
    if (!retiro) return null;
    const { codigo } = lote.instantanea();
    const rechazo = new AnimalEnRetiro(
      `El lote ${codigo} está en retiro de carne hasta el ${retiro.retiroDeCarneHasta} (${retiro.productoNombre}).`,
      { retiroHasta: retiro.retiroDeCarneHasta, loteId: lote.id.valor },
    );
    return this.retiro.decidir(operador, forzarRetiro, { retiro, rechazo });
  }

  private async avisos(operador: Operador, { tipo, causa, fecha }: CabezasPedidas): Promise<AvisoDeSalida[]> {
    const soporte = soporteDeBaja({ tipo, causa }, []);
    const regimenGeneral = await this.dependencias.regimen.esGeneral(operador, fecha);
    return avisosFiscalesDeBaja({ tipo, soporte, regimenGeneral });
  }
}
