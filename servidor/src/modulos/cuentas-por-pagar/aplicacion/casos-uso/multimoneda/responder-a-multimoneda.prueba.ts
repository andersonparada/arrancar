import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { HechoDeLiquidacion } from '../../../dominio/liquidaciones-del-mes.js';
import type { DocumentoEnMoneda } from '../../../dominio/partida-en-moneda.js';
import type { ConsultasDePartidasEnMoneda, RangoDeLaPregunta } from '../../puertos/puertos-de-partidas-en-moneda.js';
import { ResponderOperacionesConTipoPorRevisar } from './responder-operaciones-con-tipo-por-revisar.js';
import { ResponderPartidasEnMonedaExtranjera } from './responder-partidas-en-moneda-extranjera.js';

const operador = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false } as Operador;
const MES = { desde: '2026-05-01', hasta: '2026-05-31' };

const documento = (id: string, cambios: Partial<DocumentoEnMoneda> = {}): DocumentoEnMoneda => ({
  id,
  proveedor: 'Proveedor',
  tipo: 'factura',
  serie: null,
  numero: id,
  origen: 'libro_de_compras',
  esNota: false,
  moneda: 'USD',
  fechaDeEfecto: '2026-04-01',
  tipoDeCambio: '7.5',
  totalEnQuetzalesCentavos: 750000,
  retencionesEnQuetzalesCentavos: 0,
  montoOriginalCentavos: 100000,
  saldoAlFinalCentavos: 60000,
  ...cambios,
});

class ConsultasFalsas implements ConsultasDePartidasEnMoneda {
  rangos: RangoDeLaPregunta[] = [];
  constructor(
    private readonly documentos: DocumentoEnMoneda[],
    private readonly hechos: HechoDeLiquidacion[] = [],
    private readonly anulados: DocumentoEnMoneda[] = [],
  ) {}
  async documentosAlFinal(rango: RangoDeLaPregunta) {
    this.rangos.push(rango);
    return this.documentos;
  }
  async anuladosEnElRango() {
    return this.anulados;
  }
  async saldosAlInicio() {
    return new Map([['d1', 100000]]);
  }
  async hechosDeLiquidacion() {
    return this.hechos;
  }
  async operaciones(rango: RangoDeLaPregunta) {
    this.rangos.push(rango);
    return [];
  }
}

const cargaInicial = { obtener: async () => ({ fechaDeInicio: '2026-01-01' }) } as never;

describe('ResponderPartidasEnMonedaExtranjera', () => {
  it('arma una partida por documento con sus liquidaciones y la fecha de inicio de la empresa', async () => {
    const hecho: HechoDeLiquidacion = {
      ...{ documentoId: 'd1', clase: 'pago', montoCentavos: 40000, enQuetzalesCentavos: 312000 },
      ...{ cuentaAlInicio: false, cuentaAlFinal: true, desde: '2026-05-15', hasta: null },
    };
    const consultas = new ConsultasFalsas([documento('d1')], [hecho]);

    const { partidas } = await new ResponderPartidasEnMonedaExtranjera({ consultas, cargaInicial }).ejecutar(
      operador,
      MES,
    );

    expect(partidas).toHaveLength(1);
    expect(partidas[0]).toMatchObject({ registroId: 'd1', saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 60000 });
    expect(partidas[0]!.liquidaciones).toEqual([
      { fecha: '2026-05-15', montoCentavos: 40000, enQuetzalesCentavos: 312000, clase: 'pago' },
    ]);
    expect(consultas.rangos[0]).toEqual({ empresaId: 'e', ...MES, fechaDeInicio: '2026-01-01' });
  });

  it('un documento anulado en el mes con saldo pendiente se informa con una liquidación de clase anulacion', async () => {
    const anulado = documento('d1', { saldoAlFinalCentavos: 0, anuladoEl: '2026-05-10' });
    const consultas = new ConsultasFalsas([], [], [anulado]);

    const { partidas } = await new ResponderPartidasEnMonedaExtranjera({ consultas, cargaInicial }).ejecutar(
      operador,
      MES,
    );

    expect(partidas[0]).toMatchObject({ saldoAlInicioCentavos: 100000, saldoAlFinalCentavos: 0 });
    expect(partidas[0]!.liquidaciones).toEqual([
      { fecha: '2026-05-10', montoCentavos: 100000, enQuetzalesCentavos: 750000, clase: 'anulacion' },
    ]);
  });

  it('sin documentos extranjeros responde vacío', async () => {
    const consultas = new ConsultasFalsas([]);

    expect(await new ResponderPartidasEnMonedaExtranjera({ consultas, cargaInicial }).ejecutar(operador, MES)).toEqual({
      partidas: [],
    });
  });

  it('deja fuera el documento sin saldo ni movimiento', async () => {
    const consultas = new ConsultasFalsas([documento('d2', { saldoAlFinalCentavos: 0 })]);

    const { partidas } = await new ResponderPartidasEnMonedaExtranjera({ consultas, cargaInicial }).ejecutar(
      operador,
      MES,
    );

    expect(partidas).toEqual([]);
  });
});

describe('ResponderOperacionesConTipoPorRevisar', () => {
  it('pasa el rango y la fecha de inicio a la consulta', async () => {
    const consultas = new ConsultasFalsas([]);

    const respuesta = await new ResponderOperacionesConTipoPorRevisar({ consultas, cargaInicial }).ejecutar(
      operador,
      MES,
    );

    expect(respuesta).toEqual({ operaciones: [] });
    expect(consultas.rangos[0]).toEqual({ empresaId: 'e', ...MES, fechaDeInicio: '2026-01-01' });
  });
});
