import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { estanEncendidos, type DependenciasDeIntereses } from '../../apoyo/intereses/dependencias-de-intereses.js';
import { interesDeLosCargos } from '../../apoyo/intereses/interes-de-los-cargos.js';
import type { CobroConInteres } from '../../puertos/puertos-de-intereses.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export interface ReservaDeInteresesDto {
  monto: string | null;
  /** La frase que lleva el recibo; `null` si no hay nada que reservar. */
  texto: string | null;
}

const SIN_RESERVA: ReservaDeInteresesDto = { monto: null, texto: null };

const reserva = (centavos: number): ReservaDeInteresesDto => ({
  monto: deCentavos(centavos),
  texto: `Este pago no incluye los intereses por mora pendientes de Q${deCentavosConMiles(centavos)}, que se reservan.`,
});

/**
 * Pagar el capital supone pagado el interés, salvo reserva expresa (Código Civil, art. 1403). Es lo corrido a la fecha
 * del recibo en los cargos que abonó, menos lo condonado y lo cobrado y pagado hasta entonces. Lo documentado o
 * condonado después del recibo no lo cambia al reimprimirlo.
 */
export class ReservaDeInteresesDelRecibo extends CasoDeUsoConFuncion<string, ReservaDeInteresesDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, cobroId: string): Promise<ReservaDeInteresesDto> {
    const { activaciones, intereses } = this.dependencias;
    if (!(await estanEncendidos(activaciones))) return SIN_RESERVA;
    const cobro = await intereses.cobro(cobroId);
    if (!cobro) return SIN_RESERVA;
    const centavos = await this.pendienteAlRecibo(cobro);
    return centavos > 0 ? reserva(centavos) : SIN_RESERVA;
  }

  private async pendienteAlRecibo({ clienteId, fecha, registradoEn, cargoIds }: CobroConInteres): Promise<number> {
    const { intereses } = this.dependencias;
    const abonados = (await interesDeLosCargos(this.dependencias, { clienteId, hasta: fecha })).filter((i) =>
      cargoIds.includes(i.cargo.id),
    );
    if (abonados.length === 0) return 0;
    const antes = (await intereses.liquidaciones(abonados.map((i) => i.cargo.id))).filter(
      (l) => l.registradaEn <= registradoEn,
    );
    const corrido = abonados.reduce((suma, i) => suma + i.calculo.interesCentavos, 0);
    const liquidado = antes.reduce((suma, l) => suma + l.importeCentavos, 0);
    const documentos = [...new Set(antes.flatMap((l) => l.documentoDeInteresId ?? []))];
    return Math.max(0, corrido - liquidado) + (await intereses.saldoDeDocumentos(documentos, fecha));
  }
}
