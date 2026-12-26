import { describe, expect, it } from 'vitest';
import type { AjusteDePersona } from '../../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import type { DeclaracionDto, VistaPreviaDeDeclaracionDto } from '../../dto/declaracion.dto.js';
import { AnularDeclaracion } from './anular-declaracion.js';
import { ObtenerCuotaMinima } from './consultas-de-declaraciones.js';
import { entornoDeDeclaraciones, operador, vista, type OpcionesDelEntorno } from './dobles-de-declaraciones.soporte.js';
import { MarcarPresentada, type SolicitudDePresentacion } from './marcar-presentada.js';
import { PagarDeclaracion } from './pagar-declaracion.js';
import { PrepararDeclaracion } from './preparar-declaracion.js';

const MES = '2026-03-01';
const persona: AjusteDePersona = {
  trabajadorId: 't1',
  nombre: 'Persona de ejemplo',
  destino: 'produccion',
  localidadId: 'finca',
  actividad: 'agricola',
  circunscripcion: 2,
  salarioCentavos: 117936,
  cuotasCentavos: 18280,
  baseCentavos: 353808,
  baseMesCompletoCentavos: 384344,
  diasDeRelacion: 28,
  diasDelPeriodo: 28,
  calculado: true,
  ajusteCentavos: 36560,
  ajusteMaximoCentavos: 41293,
  revisar: [],
};
/** Las cuotas del doble suman Q1,400.00; con el estimado, Q1,765.60. */
const conAjuste: OpcionesDelEntorno = {
  estimado: { personas: [persona], ajusteCentavos: 36560, ajusteMaximoCentavos: 41293 },
};

async function preparada(opciones: OpcionesDelEntorno = conAjuste) {
  const entorno = entornoDeDeclaraciones(opciones);
  const ficha = (await new PrepararDeclaracion(entorno.dependencias).ejecutar(operador, {
    mes: MES,
    vista,
  })) as DeclaracionDto;
  return { ...entorno, ficha };
}

async function presentar(hecho: Awaited<ReturnType<typeof preparada>>, solicitud: Partial<SolicitudDePresentacion>) {
  return new MarcarPresentada(hecho.dependencias).ejecutar(operador, {
    declaracionId: hecho.ficha.id,
    solicitud: { numeroDePlanillaIgss: 'PL-0326', totalDeLaBoleta: '1765.60', ...solicitud },
    vista,
  });
}

describe('la cuota mínima al preparar', () => {
  it('deja el estimado congelado, sin ningún hecho contable', async () => {
    const hecho = await preparada();
    expect(hecho.ficha).toMatchObject({ ajusteEstimado: '365.60', ajusteMaximo: '412.93', total: '1400.00' });
    expect(hecho.anotaciones.eventos).toEqual([]);
    const detalle = await new ObtenerCuotaMinima(hecho.dependencias).ejecutar(operador, {
      declaracionId: hecho.ficha.id,
      vista,
    });
    expect(detalle).toMatchObject({ completo: true, ajuste: '365.60', podriaPedirMas: '47.33' });
    expect(detalle.personas).toEqual([expect.objectContaining({ nombre: 'Persona de ejemplo', ajuste: '365.60' })]);
  });

  it('con semanas sin aprobar avisa y no da el ajuste', async () => {
    const { ficha } = await preparada({
      estimado: { completo: false, personas: [], ajusteCentavos: null, ajusteMaximoCentavos: null },
    });
    expect(ficha.ajusteEstimado).toBeNull();
    expect(ficha.avisos).toEqual([{ codigo: 'cuota_minima_sin_estimar', detalle: '' }]);
  });

  it('la vista previa del mes en curso trae el estimado parcial', async () => {
    const entorno = entornoDeDeclaraciones({
      ...conAjuste,
      hoy: '2026-03-20',
      estimado: { ...conAjuste.estimado, completo: false, parcial: true },
    });
    const previa = (await new PrepararDeclaracion(entorno.dependencias).ejecutar(operador, {
      mes: MES,
      vista,
    })) as VistaPreviaDeDeclaracionDto;
    expect(previa.cuotaMinima).toMatchObject({ parcial: true, ajuste: '365.60' });
    expect(previa.cuotaMinima.personas).toHaveLength(1);
  });
});

describe('la suspensión del IGSS en el detalle', () => {
  const suspendida = { ...persona, revisar: ['suspension_en_el_mes' as const, 'varias_condiciones' as const] };

  it.each([
    { verNovedades: true, revisar: ['suspension_en_el_mes', 'varias_condiciones'] },
    { verNovedades: false, revisar: ['varias_condiciones'] },
  ])('la lee solo quien ve las ausencias (ver novedades: $verNovedades)', async ({ verNovedades, revisar }) => {
    const hecho = await preparada({ estimado: { ...conAjuste.estimado, personas: [suspendida] } });

    const detalle = await new ObtenerCuotaMinima(hecho.dependencias).ejecutar(operador, {
      declaracionId: hecho.ficha.id,
      vista: { verMontos: true, verNovedades },
    });

    expect(detalle.personas[0]!.revisar).toEqual(revisar);
  });
});

describe('la boleta del portal al presentar, pagar y anular', () => {
  it('asienta el ajuste al presentar, con el total de la boleta, y paga esa cifra con los recargos', async () => {
    const hecho = await preparada();
    const presentada = await presentar(hecho, {});
    expect(presentada).toMatchObject({ ajuste: '365.60', total: '1765.60', totalDeLaBoleta: '1765.60' });
    expect(hecho.anotaciones.eventos).toEqual(['planilla.ajuste_minimo_registrado']);

    await new PagarDeclaracion(hecho.dependencias).ejecutar(operador, {
      declaracionId: hecho.ficha.id,
      solicitud: { cuentaBancariaId: 'cuenta-1', recargos: '5.00', motivoDeLosRecargos: 'Mora del mes' },
      vista,
    });
    expect(hecho.anotaciones.montos).toEqual([177060]);
  });

  it('no presenta una boleta menor que las cuotas ni una distinta sin motivo', async () => {
    const hecho = await preparada();
    await expect(presentar(hecho, { totalDeLaBoleta: '1300.00' })).rejects.toMatchObject({
      codigo: 'boleta_menor_que_las_cuotas',
    });
    await expect(presentar(hecho, { totalDeLaBoleta: '1812.93' })).rejects.toMatchObject({
      codigo: 'motivo_del_ajuste_requerido',
    });
    const conMotivo = await presentar(hecho, { totalDeLaBoleta: '1812.93', motivoDelAjuste: 'Usó el mes completo' });
    expect(conMotivo).toMatchObject({ ajuste: '412.93', motivoDelAjuste: 'Usó el mes completo' });
  });

  it('rechaza presentar si el estimado cambió aunque las cuotas no', async () => {
    const hecho = await preparada();
    const otro = await hecho.dependencias.estimador.estimar(operador, {
      mes: MES,
      parcial: false,
      planillasSinAprobar: 0,
    });
    otro.ajusteCentavos = 0;
    await expect(presentar(hecho, {})).rejects.toMatchObject({ codigo: 'declaracion_desactualizada' });
  });

  it('anular una presentada reversa el ajuste; una preparada no publica nada', async () => {
    const hecho = await preparada();
    await presentar(hecho, {});
    const anular = new AnularDeclaracion(hecho.dependencias);
    const solicitud = { motivo: 'Faltaba una persona' };
    await anular.ejecutar(operador, { declaracionId: hecho.ficha.id, solicitud, vista });
    expect(hecho.anotaciones.eventos).toEqual(['planilla.ajuste_minimo_registrado', 'planilla.ajuste_minimo_anulado']);
  });
});
