import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { edicionNueva } from '../descuentos/edicion-de-descuento';
import {
  entregaPorEnviar,
  erroresDeLaCorreccion,
  mensajeDeLaCorreccion,
  oficioPorEnviar,
  partesDeLaOrden,
  resumenDeLaCorreccion,
  type CorreccionDeLaOrden,
} from './correccion-de-la-orden';

const porCompletar = { orden: null } as Descuento;

const correccion = (cambios: Partial<CorreccionDeLaOrden> = {}): CorreccionDeLaOrden => ({
  descuento: porCompletar,
  parte: 'oficio',
  edicion: {
    ...edicionNueva({ fecha: '2026-10-01' }),
    clase: 'embargo_comun',
    expediente: 'E-1',
    fechaDeNotificacion: '2026-10-05',
    oficioNumero: 'O-16',
    oficioFecha: '2026-10-01',
    recibidaPor: 'Ana Pérez, oficina',
    entregaOrdenada: 'al_beneficiario',
  },
  motivo: '',
  indemnizacion: null,
  resolucionId: null,
  documentoDeRespaldo: '',
  quePaso: null,
  ...cambios,
});

const datos = { fechaDeAntes: '2026-10-05', hoy: '2026-10-20' };

describe('corregir una orden ya aplicada', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el oficio se corrige sin motivo obligatorio y manda solo lo del oficio', () => {
    expect(erroresDeLaCorreccion(correccion(), datos)).toEqual({});
    const enviado = oficioPorEnviar(correccion());
    expect(enviado).toMatchObject({ oficioNumero: 'O-16', alimentosAtrasadosDesde: null, motivo: null });
    expect(enviado).not.toHaveProperty('cuota');
  });

  it('el oficio de una orden completa envía la entrega guardada, no la que se escribió sin verse', () => {
    const orden = { porCompletar: false, entregaOrdenada: 'a_una_cuenta' as const };
    const guardada = { ...orden, receptorOrdenado: 'Sindicato', cuentaDeEntrega: '111-1' };
    const actual = correccion({ descuento: { orden: guardada } as Descuento });
    Object.assign(actual.edicion, { entregaOrdenada: 'al_juzgado', receptorOrdenado: '', cuentaDeEntrega: '999-9' });

    expect(erroresDeLaCorreccion(actual, datos)).toEqual({});
    expect(oficioPorEnviar(actual)).toMatchObject({
      entregaOrdenada: 'a_una_cuenta',
      receptorOrdenado: 'Sindicato',
      cuentaDeEntrega: '111-1',
    });
  });

  it('la recepción y la entrega piden motivo; la fecha igual no se envía', () => {
    const errores = erroresDeLaCorreccion(correccion({ parte: 'recepcion' }), datos);
    expect(Object.keys(errores).sort()).toEqual(['fechaDeNotificacion', 'motivo']);
    expect(erroresDeLaCorreccion(correccion({ parte: 'entrega' }), datos)).toHaveProperty('motivo');
  });

  it('la entrega al beneficiario no manda nombre ni cuenta', () => {
    expect(entregaPorEnviar(correccion({ parte: 'entrega', motivo: 'El oficio decía otra cosa' }))).toEqual({
      entregaOrdenada: 'al_beneficiario',
      receptorOrdenado: null,
      cuentaDeEntrega: null,
      resolucionId: null,
      motivo: 'El oficio decía otra cosa',
    });
  });

  it('sin completar no se ofrece cambiar la entrega, ni repetir lo ya pedido', () => {
    const sinCompletar = { orden: { porCompletar: true } } as Descuento;
    expect(partesDeLaOrden(sinCompletar).find((p) => p.valor === 'entrega')?.bloqueo).toContain('Complete');
    const pedido = { solicitudesPendientes: [{ tipo: 'corregir_recepcion' }] } as Descuento;
    expect(partesDeLaOrden(pedido).find((p) => p.valor === 'recepcion')?.bloqueo).toContain('Ya se pidió');
  });

  it('ni la confirmación ni el resultado aconsejan terminar la orden', () => {
    const textos = (['oficio', 'recepcion', 'entrega'] as const).flatMap((parte) => [
      resumenDeLaCorreccion(correccion({ parte }), { persona: 'Berta', fechaDeAntes: '2026-10-05' }),
      mensajeDeLaCorreccion(parte, [{ codigo: 'queda_por_autorizar', detalle: '' }]),
      mensajeDeLaCorreccion(parte, []),
    ]);
    expect(textos.join(' ')).not.toMatch(/termin/i);
  });
});
