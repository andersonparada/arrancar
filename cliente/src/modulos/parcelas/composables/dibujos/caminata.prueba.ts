import { describe, expect, it } from 'vitest';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { caminataNueva, cerrar, deshacer, dibujoDeLaCaminata, marcar, puedeCerrar, type Caminata } from './caminata';
import { calidadDeSenal, esquinaDeLecturas, type EsquinaLeida } from './captura';
import { dibujoPendienteDe, type DibujoPendiente } from './dibujo-pendiente';
import { areaAproximada, areaM2, lados, margenM2 } from './figura';
import { desproyectar, proyectar } from './proyeccion';
import { largoDeEscala, lienzoDe, trazo } from './trazos';
import type { Posicion } from '../../servicios/dibujos.api';

const ORIGEN = proyectar('gtm', [-90.5, 14.6]);
const enMetros = (x: number, y: number): Posicion => desproyectar('gtm', { x: ORIGEN.x + x, y: ORIGEN.y + y });
const CUADRADO = [enMetros(0, 0), enMetros(100, 0), enMetros(100, 100), enMetros(0, 100)];
const leida = (posicion: Posicion, precisionM = 5): EsquinaLeida => ({ posicion, precisionM, lecturas: 20 });
const caminar = (): Caminata => CUADRADO.reduce((c, p) => marcar(c, leida(p)), caminataNueva());

const AJUSTES: AjustesDeSuperficie = {
  factores: { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 },
  varasPorLadoDeCuerda: 25,
  unidadParaMostrar: 'manzana',
};

describe('lecturas del GPS', () => {
  it('califica la señal', () => {
    expect([null, 4, 9, 20, 45].map((p) => calidadDeSenal(p, 10))).toEqual([
      'sin_senal',
      'buena',
      'regular',
      'mala',
      'inservible',
    ]);
  });

  it('toma la mediana e ignora lo que pasa de 30 m', () => {
    const lectura = (latitud: number, precisionM: number) => ({ latitud, longitud: -90.5, precisionM });
    const esquina = esquinaDeLecturas([lectura(14.6, 5), lectura(14.6002, 7), lectura(14.6001, 6), lectura(15, 80)]);

    expect(esquina).toEqual({ posicion: [-90.5, 14.6001], precisionM: 6, lecturas: 3 });
    expect(esquinaDeLecturas([lectura(14.6, 31)])).toBeNull();
  });
});

describe('caminata', () => {
  it('cierra marcando la primera esquina y guarda el error de cierre', () => {
    const caminata = caminar();
    expect(puedeCerrar(caminata)).toBe(true);

    const cerrada = cerrar(caminata, leida(enMetros(3, 4)));

    expect(cerrada).toMatchObject({ cerrada: true, errorDeCierreM: 5 });
    expect(deshacer(cerrada)).toMatchObject({ cerrada: false, errorDeCierreM: null });
    expect(deshacer(deshacer(cerrada)).esquinas).toHaveLength(3);
  });

  it('con dos esquinas no se cierra', () => {
    const dos = marcar(marcar(caminataNueva(), leida(CUADRADO[0]!)), leida(CUADRADO[1]!));
    expect(puedeCerrar(dos)).toBe(false);
    expect(cerrar(dos, leida(CUADRADO[0]!))).toBe(dos);
  });

  it('arma lo que se envía, con los nombres vacíos como sin dato', () => {
    const dibujo = dibujoDeLaCaminata(caminar(), { claveDeIdempotencia: 'c', hechoEl: '2026-12-28' });

    expect(dibujo).toMatchObject({ metodo: 'esquinas', geometria: [[CUADRADO]], errorDeCierreM: null });
    expect(dibujo.esquinas![0]).toEqual({ nombre: null, precisionM: 5, lecturas: 20, corte: false });
  });
});

describe('figura', () => {
  it('mide como el servidor: 1 ha, lados de 100 m y el margen', () => {
    expect(areaM2(CUADRADO)).toBeCloseTo(10_000, -1);
    expect(lados(CUADRADO, true).map(Math.round)).toEqual([100, 100, 100, 100]);
    expect(lados(CUADRADO, false)).toHaveLength(3);
    expect(Math.round(margenM2(CUADRADO, [5, 5, 5, 5]))).toBe(918);
  });

  it('dice el área con su intervalo y nunca con cuatro decimales', () => {
    expect(areaAproximada(55_199, 3_000, AJUSTES)).toBe('7.9 mz, aproximada (entre 7.5 y 8.3)');
    expect(areaAproximada(3_500, null, AJUSTES)).toBe('0.50 mz, aproximada');
  });

  it('dibuja con el norte arriba', () => {
    const lienzo = lienzoDe(CUADRADO, 0)!;
    expect(Math.round(lienzo.alto)).toBe(100);
    expect(trazo(CUADRADO.slice(0, 2), lienzo, false)).toMatch(/^M0\.00,0\.00 L100\.00,-?0\.00$/);
    expect([largoDeEscala(100), largoDeEscala(900), largoDeEscala(48)]).toEqual([20, 200, 10]);
  });
});

describe('dibujo pendiente', () => {
  const memoria = () => {
    const datos = new Map<string, string>();
    return {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
      removeItem: (k: string) => void datos.delete(k),
    };
  };
  const pendiente: DibujoPendiente = {
    parcelaId: 'p',
    parcelaCodigo: 'L-1',
    caminata: caminataNueva(),
    envio: { claveDeIdempotencia: 'c', hechoEl: '2026-12-28' },
  };

  it('solo lo recupera la misma persona en la misma empresa', () => {
    const almacen = memoria();
    dibujoPendienteDe(() => ({ usuarioId: 'u', empresaId: 'e' }), almacen).guardar(pendiente);

    expect(dibujoPendienteDe(() => ({ usuarioId: 'u', empresaId: 'e' }), almacen).leer()).toEqual(pendiente);
    expect(dibujoPendienteDe(() => ({ usuarioId: 'otra', empresaId: 'e' }), almacen).leer()).toBeNull();
    expect(dibujoPendienteDe(() => ({ usuarioId: undefined, empresaId: 'e' }), almacen).leer()).toBeNull();
  });
});
