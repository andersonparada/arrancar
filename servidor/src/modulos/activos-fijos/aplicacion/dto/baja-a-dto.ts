import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { avisosDeBaja, type DatosParaLosAvisos } from '../../dominio/avisos-de-baja.js';
import type { PropiedadesDeBaja } from '../../dominio/baja.js';
import type { CifrasDeBaja } from '../../dominio/tipos-de-baja.js';
import { actoDeBaja } from './acto-de-baja.js';
import type { ActivoDeBajaDto, BajaDto, ComponenteDeBajaDto } from './baja.dto.js';

/** Lo que la baja no sabe de sí misma: el activo, sus componentes y datos de la empresa para los avisos. */
export interface ContextoDeBajaDto {
  activo: ActivoDeBajaDto;
  componentes: ComponenteDeBajaDto[];
  /** Cuántos de los demás bienes del acto son componentes de este activo (sus hijos): el aviso solo habla de ellos. */
  hijos: number;
  /** Todas las bajas del acto (vigentes o anuladas según la de este DTO), con la propia dentro. */
  delActo: PropiedadesDeBaja[];
  incisoFiscal: DatosParaLosAvisos['incisoFiscal'];
  tipoDePersona: DatosParaLosAvisos['tipoDePersona'];
  regimenDeIva: DatosParaLosAvisos['regimenDeIva'];
  regimenDeIsr: DatosParaLosAvisos['regimenDeIsr'];
  esDeTerceros: boolean;
  esDeControl: boolean;
}

const dinero = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

function cifrasADto(cifras: CifrasDeBaja) {
  return {
    costo: deCentavos(cifras.costoCentavos),
    depreciacionAcumuladaContable: deCentavos(cifras.depreciacionAcumuladaContableCentavos),
    valorEnLibros: deCentavos(cifras.valorEnLibrosCentavos),
    costoFiscal: deCentavos(cifras.costoFiscalCentavos),
    baseFiscal: deCentavos(cifras.baseFiscalCentavos),
    depreciacionAcumuladaFiscal: deCentavos(cifras.depreciacionAcumuladaFiscalCentavos),
    valorFiscalPorDepreciar: deCentavos(cifras.valorFiscalPorDepreciarCentavos),
    cuotaDelMesContable: deCentavos(cifras.cuotaDelMesContableCentavos),
    cuotaDelMesFiscal: deCentavos(cifras.cuotaDelMesFiscalCentavos),
  };
}

const SIN_VENTA = {
  comprador: null,
  nitDelComprador: null,
  precio: null,
  iva: null,
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  resultadoContable: null,
  resultadoFiscal: null,
};

function ventaADto({ venta, resultadoContableCentavos, resultadoFiscalCentavos }: PropiedadesDeBaja) {
  if (!venta) return SIN_VENTA;
  const { comprador, nitDelComprador, serieFel, numeroFel, autorizacionFel } = venta;
  return {
    ...{ comprador, nitDelComprador, serieFel, numeroFel, autorizacionFel },
    precio: dinero(venta.precioCentavos),
    iva: dinero(venta.ivaCentavos),
    resultadoContable: dinero(resultadoContableCentavos),
    resultadoFiscal: dinero(resultadoFiscalCentavos),
  };
}

function costoFiscalADto({ costoFiscalDeLaVenta }: PropiedadesDeBaja) {
  return {
    origenDelCostoFiscal: costoFiscalDeLaVenta?.origen ?? null,
    motivoDelCostoFiscal: costoFiscalDeLaVenta?.motivo ?? null,
  };
}

/** El resultado fiscal que juzgan los avisos: el del acto entero si tiene ventas (el que ven el acta y el panel). */
export function resultadoFiscalParaAvisos(
  baja: PropiedadesDeBaja,
  delActo: readonly PropiedadesDeBaja[],
): number | null {
  if (baja.resultadoFiscalCentavos === null) return null;
  const ventas = delActo.filter((fila) => fila.venta !== null && fila.id.valor !== baja.id.valor);
  return ventas.reduce((total, fila) => total + (fila.resultadoFiscalCentavos ?? 0), baja.resultadoFiscalCentavos);
}

function avisosDe(baja: PropiedadesDeBaja, contexto: ContextoDeBajaDto): BajaDto['avisos'] {
  if (baja.estado === 'anulada') return [];
  return avisosDeBaja({
    causa: baja.causa,
    fecha: baja.fecha,
    tieneActa: baja.acta !== null,
    tipoDeActa: baja.acta?.tipo ?? null,
    tieneDenuncia: baja.denunciaArchivoId !== null,
    esDeTerceros: contexto.esDeTerceros,
    regimenDeIva: contexto.regimenDeIva,
    regimenDeIsr: contexto.regimenDeIsr,
    esDeControl: contexto.esDeControl,
    origenDelCostoFiscal: baja.costoFiscalDeLaVenta?.origen ?? null,
    componentes: contexto.hijos,
    incisoFiscal: contexto.incisoFiscal,
    tipoDePersona: contexto.tipoDePersona,
    resultadoFiscalCentavos: resultadoFiscalParaAvisos(baja, contexto.delActo),
  });
}

/** Arma el DTO de la baja con sus avisos (§6.8); el dinero sale con dos decimales. */
export function bajaADto(baja: PropiedadesDeBaja, contexto: ContextoDeBajaDto): BajaDto {
  const { id, numero, anioDeNumero, fecha, causa, descripcion, autorizadaPor, destinoDelBien } = baja;
  return {
    ...{ id: id.valor, numero, anioDeNumero, fecha, causa, descripcion, autorizadaPor, destinoDelBien },
    activo: contexto.activo,
    numeroDeDenuncia: baja.numeroDeDenuncia,
    inventarioId: baja.inventarioId,
    tipoDeActa: baja.acta?.tipo ?? null,
    tieneActa: baja.acta !== null,
    tieneDenuncia: baja.denunciaArchivoId !== null,
    ...cifrasADto(baja.cifras),
    ...ventaADto(baja),
    ...costoFiscalADto(baja),
    estado: baja.estado,
    anuladaEn: baja.anuladaEn?.toISOString() ?? null,
    motivoDeAnulacion: baja.motivoDeAnulacion,
    componentes: contexto.componentes,
    acto: actoDeBaja(baja, contexto.delActo),
    avisos: avisosDe(baja, contexto),
  };
}
