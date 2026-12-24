import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { errorDeLaNota } from './decision-de-autorizacion';
import { devolucionNueva, erroresDeDevolucion } from './edicion-de-devolucion';
import { datosDeResolucion, destinosDe, erroresDeResolucion, resolucionVacia } from './edicion-de-resolucion';
import { mensajeDelCierre, mensajeDelGuardado, quedaPorAutorizar } from './resultado-por-autorizar';
import { lineasDelCambio, porQueNoLaResuelve } from './textos-de-autorizaciones';

beforeEach(() => setActivePinia(createPinia()));

const POR_AUTORIZAR = [{ codigo: 'queda_por_autorizar', detalle: 'Espera a otra persona' }];
const HOY = '2026-12-24';

const levantamiento = () => ({
  ...resolucionVacia(HOY),
  tipo: 'levantamiento' as const,
  numero: 'L-1',
  fecha: HOY,
  recibidaPor: 'Ana Pérez',
  destinoDeLoRetenido: 'devolver_al_trabajador' as const,
  firmeza: 'consta' as const,
  llegoDelJuzgado: true,
});

describe('lo que queda por autorizar', () => {
  it('no se da por anulado ni terminado lo que solo quedó solicitado', () => {
    expect(quedaPorAutorizar(POR_AUTORIZAR)).toBe(true);
    expect(mensajeDelCierre('anular', 'Descuento anulado.', POR_AUTORIZAR)).toContain('no se ha anulado');
    expect(mensajeDelCierre('terminar', 'Descuento terminado.', POR_AUTORIZAR)).toContain('sigue vigente');
    expect(mensajeDelCierre('anular', 'Descuento anulado.', [])).toBe('Descuento anulado.');
  });

  it('un alta se guarda; una corrección por autorizar no se da por hecha', () => {
    expect(mensajeDelGuardado(true, POR_AUTORIZAR)).toBe('Descuento registrado.');
    expect(mensajeDelGuardado(false, POR_AUTORIZAR)).toContain('autorice');
    expect(mensajeDelGuardado(false, undefined)).toBe('Descuento corregido.');
  });
});

describe('la resolución', () => {
  it('un levantamiento completo pasa y pide confirmar que llegó del juzgado', () => {
    expect(erroresDeResolucion(levantamiento(), HOY)).toEqual({});
    const copia = { ...levantamiento(), llegoDelJuzgado: false };
    expect(erroresDeResolucion(copia, HOY)).toHaveProperty('llegoDelJuzgado');
  });

  it('no puede recibirse en el futuro ni antes de su fecha', () => {
    expect(erroresDeResolucion({ ...levantamiento(), recibidaEl: '2026-12-25' }, HOY)).toHaveProperty('recibidaEl');
    expect(erroresDeResolucion({ ...levantamiento(), recibidaEl: '2026-12-01' }, HOY)).toHaveProperty('fecha');
  });

  it('solo manda lo que su tipo lleva', () => {
    const datos = datosDeResolucion({ ...levantamiento(), tipo: 'no_pagar', montoAlcanzado: '1,000.00' });
    expect(datos).toMatchObject({ destinoDeLoRetenido: null, firmeza: null, montoAlcanzado: '1000.00' });
    expect(destinosDe('sobre_lo_retenido')).not.toContain('no_lo_dice');
  });
});

describe('la devolución', () => {
  const resumen: ResumenDeResoluciones = {
    resoluciones: [],
    porSolicitar: '500.00',
    porReintegrar: '0.00',
    autorizadoPorUsted: false,
  };

  it('propone lo que el servidor dice y no deja pasarse', () => {
    const edicion = { ...devolucionNueva(resumen), resolucionId: 'r1', motivo: 'El juzgado ordena devolver' };
    expect(edicion.monto).toBe('500.00');
    expect(erroresDeDevolucion(edicion, '500.00')).toEqual({});
    expect(erroresDeDevolucion({ ...edicion, monto: '500.01' }, '500.00')).toHaveProperty('monto');
  });
});

describe('la bandeja', () => {
  it('dice antes y después con nombres legibles y calla el cierre', () => {
    const lineas = lineasDelCambio({
      anterior: { fecha_de_notificacion: '2026-01-01', estado: 'vigente' },
      nuevo: { fecha_de_notificacion: null, estado: 'terminado' },
    });
    expect(lineas).toEqual([{ etiqueta: 'Fecha en que se recibió', antes: expect.any(String), despues: '—' }]);
  });

  it('quien pidió o registró la resolución no la autoriza', () => {
    expect(porQueNoLaResuelve({ esMia: true, registreLaResolucion: true })).toContain('retirarla');
    expect(porQueNoLaResuelve({ esMia: false, registreLaResolucion: true })).toContain('registró');
    expect(porQueNoLaResuelve({ esMia: false, registreLaResolucion: false })).toBeNull();
  });

  it('la nota es opcional al autorizar y obligatoria al dejar sin efecto', () => {
    expect(errorDeLaNota('autorizar', '')).toBeNull();
    expect(errorDeLaNota('rechazar', 'corta')).not.toBeNull();
    expect(errorDeLaNota('quitar', '')).not.toBeNull();
  });
});
