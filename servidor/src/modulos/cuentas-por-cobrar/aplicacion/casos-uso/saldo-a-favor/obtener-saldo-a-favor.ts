import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import { esEfectivoPorDepositar, type CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import type { NotaConSaldoDto, ReciboConSaldoDto, SaldoAFavorDto } from '../../dto/saldo-a-favor.dto.js';
import type { DocumentoConSaldo, SaldosAlCorte } from '../../puertos/puertos-de-aplicaciones.js';
import type { SaldosDeCobros } from '../../puertos/puertos-de-saldo-a-favor.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface DependenciasDeVerSaldoAFavor {
  guardia: GuardiaDeFunciones;
  saldos: Pick<SaldosDeCobros, 'conSaldoDelCliente'>;
  documentos: SaldosAlCorte;
}

const reciboDto = (cobro: CobroConSaldo): ReciboConSaldoDto => ({
  cobroId: cobro.id,
  numeroImpreso: cobro.numeroImpreso,
  fecha: cobro.fecha,
  forma: cobro.forma,
  medio: cobro.medio,
  deControl: cobro.esDeControl,
  pideSegundaPersona: cobro.forma === 'directo',
  efectivoPorDepositar: esEfectivoPorDepositar(cobro),
  libre: deCentavos(cobro.libreCentavos),
  reservadoPara: cobro.reservadoPara ?? null,
});

const notaDto = ({ documento, saldoCentavos }: DocumentoConSaldo): NotaConSaldoDto => ({
  abonoId: documento.id,
  documento: etiquetaDe(documento),
  fecha: documento.fechaEmision,
  libre: deCentavos(saldoCentavos),
});

/** De dónde sale lo que el cliente tiene a favor hoy: recibos con sobrante y notas sin aplicar (§3.6 de cartera). */
export class ObtenerSaldoAFavor extends CasoDeUsoConFuncion<string, SaldoAFavorDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeVerSaldoAFavor) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, clienteId: string): Promise<SaldoAFavorDto> {
    const recibos = await this.dependencias.saldos.conSaldoDelCliente(clienteId);
    const documentos = await this.dependencias.documentos.documentosDelCliente(clienteId, null);
    const notas = documentos.filter(({ documento, saldoCentavos }) => documento.clase === 'abono' && saldoCentavos > 0);
    const total = [...recibos.map((r) => r.libreCentavos), ...notas.map((n) => n.saldoCentavos)].reduce(
      (suma, centavos) => suma + centavos,
      0,
    );
    return { clienteId, total: deCentavos(total), recibos: recibos.map(reciboDto), notas: notas.map(notaDto) };
  }
}
