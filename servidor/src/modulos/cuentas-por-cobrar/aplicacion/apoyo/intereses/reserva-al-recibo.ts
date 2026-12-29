import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { CobroConInteres, ReservaGuardada } from '../../puertos/puertos-de-intereses.js';
import { estanEncendidos, type DependenciasDeIntereses } from './dependencias-de-intereses.js';
import { interesDeLosCargos } from './interes-de-los-cargos.js';

export const SIN_RESERVA: ReservaGuardada = { monto: null, texto: null };

export const reservaDe = (centavos: number): ReservaGuardada =>
  centavos > 0
    ? {
        monto: deCentavos(centavos),
        texto: `Este pago no incluye los intereses por mora pendientes de Q ${deCentavosConMiles(centavos)}, que se reservan.`,
      }
    : SIN_RESERVA;

/**
 * Lo corrido a la fecha del recibo en los cargos que abonó, menos lo condonado y lo cobrado y pagado hasta entonces
 * (Código Civil, art. 1403: pagar el capital supone pagado el interés, salvo reserva expresa). En centavos.
 */
export async function pendienteAlRecibo(
  dependencias: DependenciasDeIntereses,
  { clienteId, fecha, registradoEn, cargoIds }: CobroConInteres,
): Promise<number> {
  const { intereses } = dependencias;
  const abonados = (await interesDeLosCargos(dependencias, { clienteId, hasta: fecha })).filter((i) =>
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

/**
 * Deja en el recibo que se está registrando su reserva de ese momento, en la misma transacción: después se reimprime igual
 * aunque se apague la mora, cambie la tasa o se condone. Con la mora apagada queda «sin reserva», como nació.
 */
export class FijarReservaDelRecibo {
  constructor(private readonly dependencias: DependenciasDeIntereses) {}

  async fijar(cobroId: string): Promise<void> {
    const { activaciones, intereses } = this.dependencias;
    if (!(await estanEncendidos(activaciones))) return;
    const cobro = await intereses.cobro(cobroId);
    if (!cobro) return;
    const reserva = reservaDe(await pendienteAlRecibo(this.dependencias, cobro));
    // Se escribe también «sin reserva»: un cálculo posterior en la misma transacción reemplaza al anterior.
    await intereses.guardarReserva(cobroId, reserva);
  }
}
