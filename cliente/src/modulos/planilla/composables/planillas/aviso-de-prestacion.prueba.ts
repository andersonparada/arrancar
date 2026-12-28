import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Planilla } from '../../servicios/planillas.api';
import { avisosDelCalculo } from './avisos-del-calculo';
import { textoDeAvisoDeRecibo } from './avisos-de-recibo';
import { detallesDeLaFicha, pagaDiasTrabajados, periodoQuePaga } from './detalles-de-planilla';
import {
  accionesDeLaPlanilla,
  aprobacionCerrada,
  datosDeAprobacion,
  motivosPedidos,
  problemasDeAprobacion,
} from './edicion-de-planilla';

const bono = {
  tipo: 'bono_14',
  periodoDePrestacion: '2026-07-01',
  estado: 'borrador',
  numero: 1,
  anio: 2027,
} as Planilla;

beforeEach(() => setActivePinia(createPinia()));

describe('la planilla de Bono 14 en su ficha', () => {
  it('dice el período que paga, sin mes del IGSS ni días trabajados', () => {
    const etiquetas = detallesDeLaFicha(bono, 'Semanal').map(({ etiqueta }) => etiqueta);

    expect(periodoQuePaga(bono)).toEqual({ desde: '2026-07-01', hasta: '2027-06-30' });
    expect(etiquetas).toContain('Período que paga');
    expect(etiquetas).not.toContain('Mes del IGSS');
    expect(pagaDiasTrabajados('bono_14')).toBe(false);
    expect(accionesDeLaPlanilla(bono).capturarNovedades).toBe(false);
  });

  it('pide un solo motivo por los datos incompletos, solo si la empresa lo exige', () => {
    const revision = {
      diasSinAnotar: { cuadrillas: [], personas: [] },
      personasSinIgss: [],
      datosIncompletos: [{ trabajadorId: 't', nombre: 'Ana', avisos: ['ordinaria_sin_aprobar'] }],
      exigeMotivoDatosIncompletos: true,
    } as never;
    const pedidos = motivosPedidos(null, null, revision);
    const edicion = { ...aprobacionCerrada(), motivoDatosIncompletos: ' Se paga con lo que hay ' };

    expect(pedidos.datosIncompletos).toBe(true);
    expect(problemasDeAprobacion(aprobacionCerrada(), pedidos)).toHaveProperty('motivoDatosIncompletos');
    expect(datosDeAprobacion(edicion, pedidos).motivoDatosIncompletos).toBe('Se paga con lo que hay');
  });
});

describe('los avisos nuevos en palabras', () => {
  it('no muestra códigos', () => {
    const codigos = [
      'sin_prueba_del_periodo',
      'falta_ordinario_del_saldo',
      'recibos_no_cubren_el_comienzo',
      'ordinaria_sin_aprobar',
      'dias_suspendidos_sin_declarar',
      'calculado_con_datos_disponibles',
      'permiso_sin_goce_en_el_periodo',
      'pago_atrasado',
    ];

    for (const codigo of codigos) expect(textoDeAvisoDeRecibo(codigo)).not.toBe(codigo.replaceAll('_', ' '));
  });

  it('quienes no entran no se confunden con quienes no tenían nada que pagar', () => {
    const resultado = {
      ajustesDescartados: 0,
      sinRecibo: [
        { trabajadorId: 'a', codigo: 'prestacion_ya_pagada' },
        { trabajadorId: 'b', codigo: 'sin_datos_para_calcular' },
      ],
    } as never;

    expect(avisosDelCalculo(resultado)).toEqual([
      '1 persona ya tiene pagado este período.',
      '1 persona quedó sin recibo porque no hay datos para calcular: revise Saldos iniciales.',
    ]);
  });
});
