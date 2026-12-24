import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  normalizarLosCheques,
  normalizarOtrosMedios,
  totalDeCheques,
  type ChequeContado,
  type MedioDeclarado,
} from './cheques-del-arqueo.js';
import { normalizarElConteo, totalDelConteo, type LineaDeConteo } from './conteo-de-efectivo.js';
import { ArqueoYaAnulado, MotivoDeDiferenciaObligatorio } from './errores-de-arqueos.js';
import type { EsperadoDelTurno } from './esperado-del-turno.js';

export type ArqueoId = Identificador<'Arqueo'>;
export type ClaseDeArqueo = 'parcial' | 'de_cierre';

/** Un medio que no es efectivo ni cheque: lo declarado frente a lo esperado, en centavos. */
export interface OtroMedioDelArqueo {
  medioId: string;
  declaradoEnCentavos: number;
  esperadoEnCentavos: number;
  /** La persona dejó el medio en blanco: no es lo mismo que declarar cero. */
  sinDeclarar?: true;
}

export interface PropiedadesDeArqueo {
  id: ArqueoId;
  empresaId: Identificador<'Empresa'>;
  turnoId: string;
  cajaId: string;
  clase: ClaseDeArqueo;
  arqueadoPor: string;
  conteo: LineaDeConteo[];
  efectivoContadoEnCentavos: number;
  efectivoEsperadoEnCentavos: number;
  cheques: ChequeContado[];
  chequesContadosEnCentavos: number;
  chequesEsperadosEnCentavos: number;
  otrosMedios: OtroMedioDelArqueo[];
  motivoDeDiferencia: string | null;
  eraCiego: boolean;
  estado: 'vigente' | 'anulada';
}

/** Lo necesario para registrar un arqueo: lo que contó el cajero y lo que el servidor sabe del turno. */
export interface DatosParaRegistrarArqueo {
  empresaId: Identificador<'Empresa'>;
  turnoId: string;
  cajaId: string;
  clase: ClaseDeArqueo;
  arqueadoPor: string;
  conteo: readonly LineaDeConteo[];
  cheques: readonly ChequeContado[];
  otrosMedios: readonly MedioDeclarado[];
  motivoDeDiferencia: string | null;
  esperado: EsperadoDelTurno;
  /** Diferencia de efectivo que se acepta sin motivo, en centavos. */
  toleranciaEnCentavos: number;
  eraCiego: boolean;
}

/** Cada medio declarado con lo esperado de ese medio; un medio esperado y no declarado queda en cero. */
function juntarOtrosMedios(declarados: readonly MedioDeclarado[], esperado: EsperadoDelTurno): OtroMedioDelArqueo[] {
  const ids = new Set([...declarados.map((d) => d.medioId), ...esperado.otrosMedios.map((e) => e.medioId)]);
  return [...ids].map((medioId) => {
    const declarado = declarados.find((d) => d.medioId === medioId);
    return {
      medioId,
      declaradoEnCentavos: declarado?.montoCentavos ?? 0,
      esperadoEnCentavos: esperado.otrosMedios.find((e) => e.medioId === medioId)?.esperadoEnCentavos ?? 0,
      ...(declarado ? {} : { sinDeclarar: true as const }),
    };
  });
}

/** Un conteo de la caja dentro de un turno, parcial o de cierre; el servidor recalcula todos los totales. */
export class Arqueo extends Entidad<ArqueoId> {
  private constructor(private propiedades: PropiedadesDeArqueo) {
    super(propiedades.id);
  }

  /**
   * @throws ConteoInvalido, ChequesInvalidos u OtrosMediosInvalidos si lo contado no cumple su forma.
   * @throws MotivoDeDiferenciaObligatorio (solo si el arqueo no es ciego) si el efectivo se aparta más que la tolerancia o los cheques no cuadran.
   */
  static registrar(datos: DatosParaRegistrarArqueo): Arqueo {
    const conteo = normalizarElConteo(datos.conteo);
    const cheques = normalizarLosCheques(datos.cheques);
    const motivo = datos.motivoDeDiferencia?.trim() || null;
    const arqueo = new Arqueo({
      id: Identificador.nuevo(),
      empresaId: datos.empresaId,
      turnoId: datos.turnoId,
      cajaId: datos.cajaId,
      clase: datos.clase,
      arqueadoPor: datos.arqueadoPor,
      conteo,
      efectivoContadoEnCentavos: totalDelConteo(conteo),
      efectivoEsperadoEnCentavos: datos.esperado.efectivoEnCentavos,
      cheques,
      chequesContadosEnCentavos: totalDeCheques(cheques),
      chequesEsperadosEnCentavos: datos.esperado.chequesEnCentavos,
      otrosMedios: juntarOtrosMedios(normalizarOtrosMedios(datos.otrosMedios), datos.esperado),
      motivoDeDiferencia: motivo,
      eraCiego: datos.eraCiego,
      estado: 'vigente',
    });
    arqueo.exigirMotivoSiHaceFalta(datos);
    return arqueo;
  }

  static reconstruir(propiedades: PropiedadesDeArqueo): Arqueo {
    return new Arqueo(propiedades);
  }

  /** Contado menos esperado en efectivo, en centavos (negativa = faltante). */
  get diferenciaEnCentavos(): number {
    return this.propiedades.efectivoContadoEnCentavos - this.propiedades.efectivoEsperadoEnCentavos;
  }

  /** Contado menos esperado en cheques, en centavos. */
  get diferenciaDeChequesEnCentavos(): number {
    return this.propiedades.chequesContadosEnCentavos - this.propiedades.chequesEsperadosEnCentavos;
  }

  /** Un arqueo ciego nunca responde distinto según cuadre o no: la diferencia la ve quien tiene `arqueos.ver-esperado`. */
  private exigirMotivoSiHaceFalta(datos: DatosParaRegistrarArqueo): void {
    const { eraCiego, motivoDeDiferencia } = this.propiedades;
    if (eraCiego || motivoDeDiferencia || !this.fueraDeTolerancia(datos.toleranciaEnCentavos)) return;
    throw new MotivoDeDiferenciaObligatorio();
  }

  private fueraDeTolerancia(toleranciaEnCentavos: number): boolean {
    return Math.abs(this.diferenciaEnCentavos) > toleranciaEnCentavos || this.diferenciaDeChequesEnCentavos !== 0;
  }

  /** @throws ArqueoYaAnulado */
  exigirVigente(): void {
    if (this.propiedades.estado === 'anulada') throw new ArqueoYaAnulado();
  }

  /** Un arqueo anulado se conserva: no puede usarse para cerrar el turno. @throws ArqueoYaAnulado */
  anular(): void {
    this.exigirVigente();
    this.propiedades = { ...this.propiedades, estado: 'anulada' };
  }

  instantanea(): Readonly<PropiedadesDeArqueo> {
    return { ...this.propiedades };
  }
}
