import type { LineaDeSaldoDeAuxiliar, SaldosDeAuxiliares } from '../../../../core/contratos/contabilidad.contratos.js';
import type {
  ConsultasParaContabilidad,
  DocumentosSinAsignarAlCorte,
} from '../../puertos/consultas-para-contabilidad.js';

const linea = (
  rol: LineaDeSaldoDeAuxiliar['rol'],
  montoCentavos: number,
  etiqueta: string,
): LineaDeSaldoDeAuxiliar => ({
  rol,
  llave: null,
  terceroId: null,
  montoCentavos,
  etiqueta,
});

function avisoDeAtrasados({ atrasados }: DocumentosSinAsignarAlCorte): string[] {
  if (atrasados.cantidad === 0) return [];
  return [
    `Cuentas por liquidar tiene ${atrasados.cantidad} documento(s) con más de 30 días sin asignar a un anticipo` +
      `${atrasados.desde ? ` (el más antiguo, del ${atrasados.desde})` : ''}.`,
  ];
}

/**
 * Responde a Contabilidad lo que Cuentas por liquidar sabe de su lado (pregunta `contabilidad.saldos_de_auxiliares`): lo que
 * los anticipos en curso tienen por justificar (`anticipos_por_liquidar`) y el total de documentos del libro que tiene sin
 * asignar (`documentos_por_asignar`, V-2); en `pendientes`, cuántos llevan más de 30 días. Las dos líneas se informan siempre
 * (aun en cero) para que la cuadratura compare esas cuentas. Corre en la transacción de quien pregunta.
 */
export class ResponderAContabilidadDeCuentasPorLiquidar {
  constructor(private readonly consultas: ConsultasParaContabilidad) {}

  async saldos({ fecha }: { fecha: string }): Promise<SaldosDeAuxiliares> {
    const [anticipos, sinAsignar] = await Promise.all([
      this.consultas.anticiposPorLiquidar(fecha),
      this.consultas.documentosSinAsignar(fecha),
    ]);
    return {
      nombreDelModulo: 'Cuentas por liquidar',
      lineas: [
        linea(
          'anticipos_por_liquidar',
          anticipos.porJustificarCentavos,
          `Anticipos por liquidar (${anticipos.cantidad})`,
        ),
        linea(
          'documentos_por_asignar',
          sinAsignar.saldoCentavos,
          `Documentos sin asignar de Cuentas por liquidar (${sinAsignar.cantidad})`,
        ),
      ],
      pendientes: avisoDeAtrasados(sinAsignar),
    };
  }
}
