import type { AvisoDeLabor, EquivalenciaPorHora } from '../../dominio/avisos-de-precio.js';
import type { CantidadPropuesta, EstadoDePrecio, FormaDePagoDeLabor } from '../../dominio/datos-de-labor.js';
import type { DatosDeForma, DatosDeLabor } from '../../dominio/datos-de-labor.js';

/** Quién mira: si ve precios (`montos.ver` o `precios-de-labor.ver`). */
export interface VistaDeLabores {
  verPrecios: boolean;
}

/** El precio que rige hoy, general (`localidadId` nulo) o de una finca. */
export interface PrecioRigeDto {
  id: string;
  localidadId: string | null;
  localidadNombre: string | null;
  /** Nulo para quien no ve precios. */
  precio: string | null;
  vigenteDesde: string;
}

export interface FormaDeLaborDto {
  id: string;
  laborId: string;
  variante: string | null;
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  medida: string | null;
  usaJornalDeLaPersona: boolean;
  seSumaAlDia: boolean;
  cantidadPropuesta: CantidadPropuesta;
  /** Nulo también sin Cultivos. */
  m2PorUnidad: string | null;
  conceptoId: string;
  conceptoNombre: string;
  predeterminada: boolean;
  activo: boolean;
  preciosVigentes: PrecioRigeDto[];
  /** El siguiente precio ya cargado para después de hoy, general y de cada finca. */
  preciosProximos: PrecioRigeDto[];
}

export interface LaborDto extends Omit<DatosDeLabor, 'destinoDelCosto'> {
  id: string;
  destinoDelCosto: DatosDeLabor['destinoDelCosto'];
  activo: boolean;
  formas: FormaDeLaborDto[];
  /** Al enlazarla: días ya anotados sin siembra y sin planilla aprobada, que no cambian solos. */
  diasSinSiembra?: string[];
}

export interface SolicitudDeLabor extends DatosDeLabor {
  /** La labor de Cultivos con la que se enlaza al guardar («¿En qué se trabaja?»: en una siembra). */
  tipoDeLaborId?: string | null;
}

/** Sin concepto se usa el de ley de su forma; sin `usaJornalDeLaPersona`, lo propio de la forma. */
export type SolicitudDeForma = Omit<DatosDeForma, 'conceptoId' | 'usaJornalDeLaPersona'> & {
  conceptoId: string | null;
  usaJornalDeLaPersona: boolean | null;
};

export interface PrecioDeLaborDto {
  id: string;
  formaDeLaborId: string;
  localidadId: string | null;
  localidadNombre: string | null;
  precio: string;
  vigenteDesde: string;
  motivo: string | null;
  acuerdoFirmadoEn: string | null;
  estado: EstadoDePrecio;
  motivoDeAnulacion: string | null;
}

/** El precio como lo ve quien pregunta: sin permiso de ver montos, la cifra va en `null`. */
export type PrecioDeLaborVisibleDto = Omit<PrecioDeLaborDto, 'precio'> & { precio: string | null };

export interface SolicitudDePrecio {
  formaDeLaborId: string;
  localidadId: string | null;
  precio: string;
  vigenteDesde: string;
  motivo: string | null;
  acuerdoFirmadoEn: string | null;
}

export interface PrecioConAvisos {
  precio: PrecioDeLaborVisibleDto;
  avisos: AvisoDeLabor[];
}

/** Un precio por día o por hora que ya queda, o va a quedar, bajo el mínimo. */
export interface PrecioQueNoAlcanzaDto {
  formaDeLaborId: string;
  laborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePagoDeLabor;
  localidadId: string | null;
  localidadNombre: string | null;
  precio: string;
  minimoDiario: string;
  /** Solo en los precios por hora. */
  porHora: EquivalenciaPorHora | null;
  /** Desde qué día no alcanza: hoy, o cuando rige el mínimo ya cargado. */
  desde: string;
}
