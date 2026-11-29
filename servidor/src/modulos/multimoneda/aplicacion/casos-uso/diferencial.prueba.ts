import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { TipoDeCambio } from '../../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../../core/contratos/multimoneda.contratos.js';
import { TipoDeCierreFaltante } from '../../dominio/errores.js';
import type { NombreDelMetodo } from '../../dominio/metodos/metodo-de-diferencial.js';
import { partida } from '../../dominio/partidas-de-prueba.soporte.js';
import type { RegimenDeLaEmpresa } from '../../dominio/sugerencia-fiscal.js';
import type { TiposDelDia } from '../puertos/puertos-del-diferencial.js';
import { OperacionesPorRevisar } from './operaciones-por-revisar.js';
import { ReporteDelDiferencial } from './reporte-del-diferencial.js';

const operador: Operador = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false };

/** Tipos publicados por fecha; una fecha sin tipo propio usa el de `anterior`, si se indica. */
function tiposDe(publicados: Record<string, string>, anterior?: { fecha: string; usa: string }): TiposDelDia {
  return {
    async vigente(_moneda, fecha) {
      const propio = publicados[fecha];
      if (propio) return { tipo: TipoDeCambio.crear(propio), fechaDelTipo: fecha };
      const usado = anterior?.fecha === fecha ? publicados[anterior.usa] : undefined;
      return usado ? { tipo: TipoDeCambio.crear(usado), fechaDelTipo: anterior!.usa } : null;
    },
  };
}

function reporte(opciones: {
  partidas: PartidaEnMonedaExtranjera[];
  tipos: TiposDelDia;
  metodo?: NombreDelMetodo;
  regimen?: RegimenDeLaEmpresa | null;
}) {
  return new ReporteDelDiferencial({
    preguntas: { partidas: async () => opciones.partidas, operaciones: async () => [] },
    tipos: opciones.tipos,
    regimen: { en: async () => opciones.regimen ?? null },
    metodo: { de: async () => opciones.metodo ?? 'acumulativo' },
  });
}

const existente = partida({
  fechaDeOrigen: '2026-10-10',
  saldoAlInicioCentavos: 100000,
  saldoAlFinalCentavos: 100000,
});
const tipos = { '2026-10-31': '7.70', '2026-11-30': '7.75' };

describe('ReporteDelDiferencial', () => {
  it('usa el método de la empresa', async () => {
    const acumulativo = await reporte({ partidas: [existente], tipos: tiposDe(tipos) }).ejecutar(operador, {
      mes: '2026-11',
    });
    const reversion = await reporte({ partidas: [existente], tipos: tiposDe(tipos), metodo: 'reversion' }).ejecutar(
      operador,
      { mes: '2026-11' },
    );

    expect(acumulativo).toMatchObject({ metodo: 'acumulativo', totales: { noRealizadoCentavos: -5000 } });
    expect(reversion).toMatchObject({ metodo: 'reversion', totales: { noRealizadoCentavos: -5000 } });
    expect(acumulativo.filas[0]).toMatchObject({ baseEnQuetzalesCentavos: 770000 });
  });

  it('avisa cuando el tipo de cierre es de un día anterior y cuando no hay régimen', async () => {
    const sinTipoDelCierre = tiposDe(
      { '2026-10-31': '7.70', '2026-11-29': '7.74' },
      { fecha: '2026-11-30', usa: '2026-11-29' },
    );

    const informe = await reporte({ partidas: [existente], tipos: sinTipoDelCierre }).ejecutar(operador, {
      mes: '2026-11',
    });

    expect(informe.tiposDeCierre).toEqual([
      { moneda: 'USD', fecha: '2026-11-30', fechaDelTipo: '2026-11-29', referencia: '7.74' },
    ]);
    expect(informe.avisos).toHaveLength(2);
  });

  it('con régimen sugiere el trato del no realizado', async () => {
    const regimen = { regimenIva: 'general', regimenIsr: 'utilidades' };

    const informe = await reporte({ partidas: [existente], tipos: tiposDe(tipos), regimen }).ejecutar(operador, {
      mes: '2026-11',
    });

    expect(informe.filas[0]!.sugerenciaDelNoRealizado?.trato).toBe('deducible');
    expect(informe.avisos).toEqual([]);
  });

  it('con reversión el resultado del mes es el efecto del mes: no realizado más la reversión del cierre anterior', async () => {
    const acumulada = { ...existente, valorOriginalEnQuetzalesCentavos: 760000 };

    const informe = await reporte({ partidas: [acumulada], tipos: tiposDe(tipos), metodo: 'reversion' }).ejecutar(
      operador,
      { mes: '2026-11' },
    );

    expect(informe.filas[0]).toMatchObject({
      noRealizadoCentavos: -15000,
      reversionCentavos: 10000,
      resultadoCentavos: -5000,
    });
    expect(informe.totales).toMatchObject({ reversionCentavos: 10000, perdidasCentavos: -5000, gananciasCentavos: 0 });
  });

  it('un pago anulado sobre una partida saldada no pide el tipo de inicio de más ni corta el reporte, con B y con C', async () => {
    const publicados = { '2026-11-30': '7.80', '2026-12-31': '7.75' };
    const saldadaYAnulada = partida({
      fechaDeOrigen: '2026-10-05',
      valorOriginalEnQuetzalesCentavos: 77000,
      montoOriginalCentavos: 10000,
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 10000,
      liquidaciones: [{ fecha: '2026-12-02', montoCentavos: -10000, enQuetzalesCentavos: -78000, clase: 'pago' }],
    });
    const nacidaYAnulada = partida({
      fechaDeOrigen: '2026-12-01',
      valorOriginalEnQuetzalesCentavos: 77000,
      montoOriginalCentavos: 10000,
      saldoAlInicioCentavos: 0,
      saldoAlFinalCentavos: 10000,
      liquidaciones: [
        { fecha: '2026-12-02', montoCentavos: 10000, enQuetzalesCentavos: 78000, clase: 'pago' },
        { fecha: '2026-12-03', montoCentavos: -10000, enQuetzalesCentavos: -78000, clase: 'pago' },
      ],
    });

    const resultados: string[] = [];
    for (const metodo of ['acumulativo', 'reversion'] as const) {
      for (const p of [saldadaYAnulada, nacidaYAnulada]) {
        const informe = await reporte({ partidas: [p], tipos: tiposDe(publicados), metodo }).ejecutar(operador, {
          mes: '2026-12',
        });
        expect(informe.filas).toHaveLength(1);
        resultados.push(
          `${metodo} ${p.fechaDeOrigen} ${informe.filas[0]?.realizadoCentavos} ${informe.filas[0]?.noRealizadoCentavos}`,
        );
      }
    }
    expect(resultados).toEqual([
      'acumulativo 2026-10-05 0 500',
      'acumulativo 2026-12-01 0 -500',
      'reversion 2026-10-05 1000 -500',
      'reversion 2026-12-01 0 -500',
    ]);
  });

  it('falla si no hay tipo de cierre y no pide tipos de una moneda filtrada', async () => {
    const sinTipos = reporte({ partidas: [existente], tipos: tiposDe({}) });

    await expect(sinTipos.ejecutar(operador, { mes: '2026-11' })).rejects.toBeInstanceOf(TipoDeCierreFaltante);
    const otraMoneda = await sinTipos.ejecutar(operador, { mes: '2026-11', moneda: 'EUR' });
    expect(otraMoneda.filas).toEqual([]);
  });
});

describe('OperacionesPorRevisar', () => {
  it('deja las operaciones con tipo anterior o distinto del vigente, por fecha', async () => {
    const base = {
      modulo: 'm',
      recurso: 'r',
      descripcion: 'd',
      ruta: null,
      moneda: 'USD',
      montoEnMonedaCentavos: 10000,
      montoEnQuetzalesCentavos: 77000,
    };
    const lista = new OperacionesPorRevisar({
      preguntas: {
        partidas: async () => [],
        operaciones: async () => [
          { ...base, registroId: 'b', fecha: '2026-11-20', fechaDelTipoDeCambio: '2026-11-20', tipoDeCambio: '7.7' },
          { ...base, registroId: 'a', fecha: '2026-11-10', fechaDelTipoDeCambio: '2026-11-07', tipoDeCambio: '7.7' },
          { ...base, registroId: 'c', fecha: '2026-11-21', fechaDelTipoDeCambio: '2026-11-21', tipoDeCambio: '7.7' },
        ],
      },
      tipos: tiposDe({ '2026-11-10': '7.7', '2026-11-20': '7.8', '2026-11-21': '7.7' }),
    });

    const respuesta = await lista.ejecutar(operador, { desde: '2026-11-01', hasta: '2026-11-30' });

    expect(respuesta.operaciones.map((o) => [o.registroId, o.motivos])).toEqual([
      ['a', ['tipo_anterior']],
      ['b', ['tipo_distinto_del_vigente']],
    ]);
  });
});
