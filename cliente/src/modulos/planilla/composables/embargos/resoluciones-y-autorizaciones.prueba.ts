import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import type { Autorizacion, Resolucion, ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { motivoDelCierre } from './avisos-de-la-orden';
import { errorDeLaNota, preguntaDe } from './decision-de-autorizacion';
import { detallesDeLaResolucion } from './detalles-de-autorizacion';
import { devolucionNueva, erroresDeDevolucion, resumenDeLaDevolucion } from './edicion-de-devolucion';
import {
  avisoDeFirmeza,
  datosDeResolucion,
  destinosDe,
  erroresDeResolucion,
  resolucionVacia,
} from './edicion-de-resolucion';
import { mensajeDelCierre, mensajeDelGuardado, quedaPorAutorizar } from './resultado-por-autorizar';
import { efectoDeAutorizar, lineasDelCambio, porQueNoLaResuelve } from './textos-de-autorizaciones';
import { casillaDeAutorizar } from './textos-de-autorizaciones';
import { pideReceptor } from './textos-del-oficio';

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
    terminacion: null,
    pendientes: [],
    retenidoPorOtraOrden: false,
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

describe('lo que ve quien pide o autoriza', () => {
  const resolucion: Resolucion = {
    ...datosDeResolucion({ ...levantamiento(), firmeza: 'no_consta', otras: { o2: 'favorece', o3: 'nombra' } }),
    id: 'r1',
    descuentoId: 'o1',
    anulada: false,
    motivoDeAnulacion: null,
  };
  const orden = (id: string, expediente: string) => ({ id, expediente, clase: 'embargo_alimentos' }) as Descuento;
  const ordenes = { orden: orden('o1', 'E-1'), otrasOrdenes: [orden('o2', 'E-2'), orden('o3', 'E-3')] };
  const valorDe = (etiqueta: string, de = ordenes) =>
    detallesDeLaResolucion(resolucion, de).find((dato) => dato.etiqueta === etiqueta)?.valor;

  it('la firmeza y las órdenes que nombra, diciendo cuál favorece', () => {
    expect(valorDe('Firmeza')).toBe('No consta');
    expect(valorDe('Favorece a')).toContain('E-2');
    expect(valorDe('Favorece a')).not.toContain('E-3');
    expect(valorDe('Además nombra')).toContain('E-3');
    expect(valorDe('Registrada en la orden')).toBeUndefined();
  });

  it('al decidir sobre la favorecida dice que es esta y en cuál se registró', () => {
    const desdeLaOtra = { orden: orden('o2', 'E-2'), otrasOrdenes: [orden('o1', 'E-1'), orden('o3', 'E-3')] };
    expect(valorDe('Favorece a', desdeLaOtra)).toContain('Esta orden');
    expect(valorDe('Registrada en la orden', desdeLaOtra)).toContain('E-1');
  });

  it('avisa al devolver o terminar sin que conste la firmeza, y no en lo demás', () => {
    expect(avisoDeFirmeza('devolver', resolucion)).toContain('No consta');
    expect(avisoDeFirmeza('terminar', resolucion)).toContain('retener');
    expect(avisoDeFirmeza('cambiar_entrega', resolucion)).toBeNull();
    expect(avisoDeFirmeza('devolver', { firmeza: 'consta' })).toBeNull();
    expect(avisoDeFirmeza('devolver', null)).toBeNull();
  });

  it('las confirmaciones de pedir y de autorizar repiten el aviso', () => {
    const solicitud = { tipo: 'devolver', monto: '500.00' } as Autorizacion;
    expect(preguntaDe('autorizar', solicitud, resolucion).mensaje).toContain('No consta');
    expect(preguntaDe('rechazar', solicitud, resolucion).mensaje).not.toContain('No consta');
    const resumen: ResumenDeResoluciones = {
      resoluciones: [{ ...resolucion, sirveParaTerminar: true, rigeDesdeLaFecha: null, sirveParaDevolver: true }],
      porSolicitar: '500.00',
      porReintegrar: '0.00',
      autorizadoPorUsted: false,
      terminacion: null,
      pendientes: [],
      retenidoPorOtraOrden: false,
    };
    expect(resumenDeLaDevolucion(devolucionNueva(resumen), 'Juan', resumen)).toContain('No consta');
  });
});

describe('los avisos de una orden', () => {
  it('el monto a autorizar se dice dentro de la frase', () => {
    const efecto = efectoDeAutorizar({ tipo: 'devolver', monto: '120.00' });
    expect(efecto).toMatch(/^Se podrán devolver Q\s?120\.00 a la persona\./);
  });

  it('terminar por lo que mandó el juzgado trae el motivo escrito', () => {
    const levantada = { tipo: 'levantamiento' as const, numero: 'L-1', fecha: '2026-12-05' };
    expect(motivoDelCierre(levantada)).toContain('manda dejar de retener');
    expect(motivoDelCierre(levantada).length).toBeGreaterThanOrEqual(10);
  });
});

describe('firmeza y a quién favorece', () => {
  const sobreLoRetenido = () => ({ ...levantamiento(), tipo: 'sobre_lo_retenido' as const });

  it('en «qué hacer con lo retenido» la firmeza se pide solo para devolver, y se envía si se dijo', () => {
    const sinFirmeza = { ...sobreLoRetenido(), firmeza: null };
    const devolver = { ...sinFirmeza, destinoDeLoRetenido: 'devolver_al_trabajador' as const };
    const entregar = { ...sinFirmeza, destinoDeLoRetenido: 'entregar_al_acreedor' as const };

    expect(erroresDeResolucion(devolver, HOY)).toHaveProperty('firmeza');
    expect(erroresDeResolucion(entregar, HOY)).not.toHaveProperty('firmeza');
    expect(datosDeResolucion({ ...entregar, firmeza: 'no_consta' }).firmeza).toBe('no_consta');
  });

  it('al nombrar otras órdenes hay que decir si favorece a la de la ficha', () => {
    const nombra = { ...levantamiento(), otras: { o2: 'favorece' as const } };

    expect(erroresDeResolucion(nombra, HOY)).toHaveProperty('favoreceAEsta');
    expect(datosDeResolucion({ ...nombra, favoreceAEsta: 'si' }).favoreceAEsta).toBe(true);
    expect(datosDeResolucion({ ...nombra, tipo: 'no_pagar' }).favoreceAEsta).toBe(false);
    expect(datosDeResolucion(levantamiento()).favoreceAEsta).toBeNull();
  });
});

describe('«No lo dice» y el error de registro', () => {
  it('pide la casilla al terminar por error, y al salir de «No lo dice» sin resolución', () => {
    const cambio = { anterior: { entrega_ordenada: 'no_lo_dice' }, nuevo: { entrega_ordenada: 'al_juzgado' } };

    expect(casillaDeAutorizar({ tipo: 'terminar_por_error', cambio: null, resolucionId: null })).toContain('oficio');
    expect(casillaDeAutorizar({ tipo: 'cambiar_entrega', cambio, resolucionId: null })).not.toBeNull();
    expect(casillaDeAutorizar({ tipo: 'cambiar_entrega', cambio, resolucionId: 'r1' })).toBeNull();
    expect(casillaDeAutorizar({ tipo: 'terminar', cambio: null, resolucionId: 'r1' })).toBeNull();
  });

  it('«No lo dice» no lleva juzgado ni titular', () => {
    expect(pideReceptor('no_lo_dice')).toBe(false);
    expect(pideReceptor('al_juzgado')).toBe(true);
  });

  it('una resolución de devolver sin firmeza avisa como si no constara', () => {
    expect(avisoDeFirmeza('devolver', { firmeza: null })).toContain('No consta');
    expect(avisoDeFirmeza('terminar', { firmeza: null })).toBeNull();
  });
});
