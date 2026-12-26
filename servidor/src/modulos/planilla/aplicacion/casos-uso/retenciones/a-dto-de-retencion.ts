import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { LIBERACION_FRENADA_EN_PARTE } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import type { Parte } from '../../../dominio/embargos/partes-de-la-retencion.js';
import { diasEntre, seguimientoDe, type Seguimiento } from '../../../dominio/embargos/seguimiento-de-la-retencion.js';
import type {
  FaltaInformarDto,
  PagoSinComprobanteDto,
  ParteDto,
  ReasignacionPorPagarDto,
  RetencionDto,
} from '../../dto/retencion.dto.js';
import type { PagoSinComprobante, ReasignacionPorPagar } from '../../puertos/puertos-de-retenciones.js';
import { avisosDeLaLinea } from './avisos-al-pagar.js';
import type { LineaConEstado } from './estado-de-las-retenciones.js';

export type Cifra = (centavos: number) => string | null;

export const cifraSegun =
  (verMontos: boolean): Cifra =>
  (centavos) =>
    verMontos ? deCentavos(centavos) : null;

const parteDe = (parte: Parte, cifra: Cifra): ParteDto => ({ ...parte, monto: cifra(parte.monto) });

const frenadaDe = (seLiberaHoy: number | null, cifra: Cifra): RetencionDto['liberacionFrenada'] =>
  seLiberaHoy === null ? null : { ...LIBERACION_FRENADA_EN_PARTE, seLiberaHoy: cifra(seLiberaHoy) };

function datosDeLaLinea({ linea, presentacion }: LineaConEstado) {
  const { lineaId, reciboId, planillaId, periodoDesde, periodoHasta, fechaDeDevengo, descuentoId, clase } = linea;
  return {
    ...{ lineaId, reciboId, planillaId, periodoDesde, periodoHasta, fechaDeDevengo, descuentoId, clase },
    trabajador: { id: linea.trabajadorId, nombre: presentacion.trabajadorNombre },
    beneficiario: { id: presentacion.beneficiarioId, nombre: presentacion.beneficiarioNombre },
    referencia: presentacion.referencia,
    localidadId: presentacion.localidadId,
    grupoDePagoId: presentacion.grupoDePagoId,
  };
}

/** La línea con lo que falta hacer con ella, visto hoy y con el plazo de la empresa. */
export interface LineaSeguida extends LineaConEstado {
  seguimiento: Seguimiento;
}

export function seguida(conEstado: LineaConEstado, dia: { hoy: string; plazoEnDias: number }): LineaSeguida {
  const { linea, presentacion, estado, avisos } = conEstado;
  const { clase, monto } = linea;
  const seSigue = { clase, monto, ...presentacion };
  return { ...conEstado, seguimiento: seguimientoDe(seSigue, { estado, avisos, ...dia }) };
}

export function aRetencionDto(conEstado: LineaSeguida, { hoy, cifra }: { hoy: string; cifra: Cifra }): RetencionDto {
  const { linea, estado, seguimiento, frenos } = conEstado;
  return {
    ...datosDeLaLinea(conEstado),
    ...seguimiento,
    antiguedadEnDias: diasEntre(linea.fechaDeDevengo, hoy),
    retenido: cifra(linea.monto),
    pagado: cifra(estado.pagado - linea.reasignado),
    reasignado: cifra(linea.reasignado),
    reasignadoA: conEstado.presentacion.reasignadoA ?? [],
    puedePasarse: conEstado.presentacion.puedePasarse ?? false,
    devuelto: cifra(estado.devuelto),
    enDisputa: cifra(estado.enDisputa),
    frenado: cifra(estado.frenado),
    porPagar: cifra(estado.porPagar),
    sinDisputa: parteDe(estado.sinDisputa, cifra),
    liberada: parteDe(estado.liberada, cifra),
    liberacionFrenada: frenadaDe(estado.seLiberaHoy, cifra),
    situacion: estado.situacion,
    impedimento: estado.impedimento,
    frenos,
    avisos: avisosDeLaLinea(conEstado),
  };
}

export function aReasignacionDto(uno: ReasignacionPorPagar, cifra: Cifra): ReasignacionPorPagarDto {
  const { autorizacionId, lineaId, periodoDesde, periodoHasta, descuentoId, descuentoDeOrigenId, clase } = uno;
  return {
    ...{ autorizacionId, lineaId, periodoDesde, periodoHasta, descuentoId, descuentoDeOrigenId, clase },
    trabajador: { id: uno.trabajadorId, nombre: uno.trabajadorNombre },
    beneficiario: { id: uno.beneficiarioId, nombre: uno.beneficiarioNombre },
    referencia: uno.referencia,
    referenciaDeOrigen: uno.referenciaDeOrigen,
    porPagar: cifra(uno.porPagarCentavos),
    puedePagar: uno.sirve && !uno.propia,
    propia: uno.propia,
    yaNoSirve: !uno.sirve,
  };
}

export function aFaltaInformarDto({ linea, presentacion, seguimiento }: LineaSeguida): FaltaInformarDto {
  const { lineaId, planillaId, descuentoId, periodoDesde, periodoHasta, trabajadorId } = linea;
  const { porInformar, diasDesdeLaAprobacion, vencido, urgente } = seguimiento;
  return {
    ...{ lineaId, planillaId, descuentoId, periodoDesde, periodoHasta },
    referencia: presentacion.referencia,
    trabajador: { id: trabajadorId, nombre: presentacion.trabajadorNombre },
    motivos: porInformar,
    ...{ diasDesdeLaAprobacion, vencido, urgente },
  };
}

export function aSinComprobanteDto(
  { montoCentavos, ...pago }: PagoSinComprobante,
  { hoy, cifra }: { hoy: string; cifra: Cifra },
): PagoSinComprobanteDto {
  // Como en el detalle del pago: con líneas sin ver, el total revelaría por resta lo de otra localidad o grupo.
  const monto = pago.incompleto ? null : cifra(montoCentavos);
  return { ...pago, antiguedadEnDias: diasEntre(pago.fecha, hoy), monto };
}
