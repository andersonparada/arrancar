import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { TEXTOS_DE_LA_RETENCION } from '../../../dominio/embargos/avisos-de-la-retencion.js';
import { LIBERACION_FRENADA_EN_PARTE } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import type { Parte } from '../../../dominio/embargos/partes-de-la-retencion.js';
import type { ParteDto, RetencionDto } from '../../dto/retencion.dto.js';
import type { LineaConEstado } from './estado-de-las-retenciones.js';

export type Cifra = (centavos: number) => string | null;

export const cifraSegun =
  (verMontos: boolean): Cifra =>
  (centavos) =>
    verMontos ? deCentavos(centavos) : null;

const parteDe = (parte: Parte, cifra: Cifra): ParteDto => ({ ...parte, monto: cifra(parte.monto) });

const frenadaDe = (seLiberaHoy: number | null, cifra: Cifra): RetencionDto['liberacionFrenada'] =>
  seLiberaHoy === null ? null : { ...LIBERACION_FRENADA_EN_PARTE, seLiberaHoy: cifra(seLiberaHoy) };

const diasEntre = (desde: string, hasta: string): number =>
  Math.max(0, Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000));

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

export function aRetencionDto(conEstado: LineaConEstado, { hoy, cifra }: { hoy: string; cifra: Cifra }): RetencionDto {
  const { linea, estado, avisos } = conEstado;
  return {
    ...datosDeLaLinea(conEstado),
    antiguedadEnDias: diasEntre(linea.fechaDeDevengo, hoy),
    retenido: cifra(linea.monto),
    pagado: cifra(estado.pagado),
    devuelto: cifra(estado.devuelto),
    enDisputa: cifra(estado.enDisputa),
    porPagar: cifra(estado.porPagar),
    sinDisputa: parteDe(estado.sinDisputa, cifra),
    liberada: parteDe(estado.liberada, cifra),
    liberacionFrenada: frenadaDe(estado.seLiberaHoy, cifra),
    situacion: estado.situacion,
    urgente: estado.urgente,
    impedimento: estado.impedimento,
    avisos: avisos.map((codigo) => ({ codigo, detalle: TEXTOS_DE_LA_RETENCION[codigo] })),
  };
}
