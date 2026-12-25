import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { contenidoDeBorrador, diaDelBorrador } from './borrador-del-dia';
import { diaGuardadoEnEdicion } from './dia-guardado';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { queImpideGuardar } from './impedimentos-del-dia';
import {
  dejarSinSiembra,
  elegirLote,
  elegirSiembra,
  lugarDelBorrador,
  mismoLugar,
  opcionesDeSiembra,
  textoDelLugar,
} from './lugar-del-dia';
import { CORTE, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

const EN_SIEMBRA: api.FormaDeLaPantalla = { ...CORTE, enSiembra: true };
const formas = porId([EN_SIEMBRA]);

const siembra = (cicloId: string, nombre: string): api.SiembraParaLabores => ({
  cicloId,
  codigo: cicloId.toUpperCase(),
  nombre,
  cultivo: 'Maíz',
  texto: nombre,
  parcelas: [
    { id: 'l1', codigo: 'L-1', nombre: 'Lote 1', texto: `${nombre}, L-1` },
    { id: 'l2', codigo: 'L-2', nombre: 'Lote 2', texto: `${nombre}, L-2` },
  ],
});
const MAIZ = siembra('maiz', 'Maíz de primera');
const PAPAYA = siembra('papaya', 'Papaya 2026');

function nuevaLabor(siembras: api.SiembraParaLabores[], forma = EN_SIEMBRA) {
  const dia = edicion.diaPropuesto({ ...pantallaDePrueba(), tarjetas: [] });
  const tarjeta = edicion.agregarTarjeta(dia, forma, siembras);
  edicion.tocarEnTarjeta(tarjeta, 'ana', dia);
  return { dia, tarjeta };
}

const enviada = (dia: edicion.DiaEnEdicion) => contenidoDelDia({ dia, formas }).tarjetas[0]!;

describe('la siembra y el lote de cada labor', () => {
  it('con una sola siembra viene elegida y no estorba para guardar', () => {
    const { dia } = nuevaLabor([MAIZ]);

    expect(enviada(dia).lugar).toEqual({ cicloId: 'maiz', lugares: [] });
    expect(queImpideGuardar({ dia, formas })).toBeNull();
  });

  it('con varias hay que decir cuál o que fue trabajo general', () => {
    const { dia, tarjeta } = nuevaLabor([MAIZ, PAPAYA]);

    expect(textoDelLugar(tarjeta, [MAIZ, PAPAYA])).toBe('Falta decir dónde');
    expect(queImpideGuardar({ dia, formas })).toContain('Diga dónde se hizo');

    elegirSiembra(tarjeta, null);
    expect(queImpideGuardar({ dia, formas })).toBeNull();
    expect(enviada(dia)).not.toHaveProperty('lugar');
  });

  it('el lote se manda y se lee; volver a tocar la misma siembra no lo borra', () => {
    const { dia, tarjeta } = nuevaLabor([MAIZ]);

    elegirLote(tarjeta, 'l2');
    elegirSiembra(tarjeta, 'maiz');

    expect(textoDelLugar(tarjeta, [MAIZ])).toBe('Maíz de primera, L-2');
    expect(enviada(dia).lugar?.lugares).toEqual([{ tipo: 'parcela', id: 'l2', areaM2: null, cantidad: null }]);
  });

  it('una labor que no se anota en siembras no lleva lugar', () => {
    const { dia } = nuevaLabor([MAIZ], CORTE);

    expect(enviada(dia)).not.toHaveProperty('lugar');
  });

  it('las siembras salen por nombre, con el código si se llaman igual', () => {
    const opciones = opcionesDeSiembra([PAPAYA, siembra('b', 'Maíz'), siembra('a', 'Maíz')]);

    expect(opciones.map((o) => o.nombre)).toEqual(['Maíz (A)', 'Maíz (B)', 'Papaya 2026']);
  });

  it('dos labores de distinto lote no son la misma', () => {
    const uno = nuevaLabor([MAIZ]).tarjeta;
    const otro = nuevaLabor([MAIZ]).tarjeta;
    expect(mismoLugar(uno, otro)).toBe(true);

    elegirLote(otro, 'l1');
    expect(mismoLugar(uno, otro)).toBe(false);
  });
});

describe('el lugar al corregir y en el borrador', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const lugar = { cicloId: 'maiz', lugares: [] };
  const guardado = diaGuardadoDePrueba();
  guardado.tarjetas[0]!.lugar = lugar;

  it('al corregir siempre se reenvía, aunque la siembra ya no se ofrezca', () => {
    const dia = diaGuardadoEnEdicion(pantallaDePrueba(), guardado);

    expect(contenidoDelDia({ dia, formas: porId([CORTE]) }).tarjetas[0]!.lugar).toEqual(lugar);
  });

  it('al corregir se reenvía el «Trabajo general» escogido', () => {
    const conGeneral = diaGuardadoDePrueba();
    conGeneral.tarjetas[0]!.general = true;
    const dia = diaGuardadoEnEdicion(pantallaDePrueba(), conGeneral);

    expect(contenidoDelDia({ dia, formas: porId([CORTE]) }).tarjetas[0]).toMatchObject({ general: true });
  });

  it('la propuesta repite la siembra de la última vez', () => {
    const pantalla = pantallaDePrueba();
    pantalla.tarjetas[0]!.lugar = lugar;

    expect(edicion.diaPropuesto(pantalla).tarjetas[0]!.lugar).toEqual(lugar);
  });

  it('sin lugar, la labor de siembra propuesta no se da por general: se pregunta, aun con una sola siembra', () => {
    const pantalla = { ...pantallaDePrueba(), formas: [EN_SIEMBRA], siembras: [MAIZ] };
    const dia = edicion.diaPropuesto(pantalla);
    const tarjeta = dia.tarjetas[0]!;

    expect(textoDelLugar(tarjeta, [MAIZ], true)).toBe('Falta decir dónde');
    expect(queImpideGuardar({ dia, formas })).toContain('Diga dónde se hizo');

    elegirSiembra(tarjeta, null);
    expect(queImpideGuardar({ dia, formas })).toBeNull();
    expect(textoDelLugar(tarjeta, [MAIZ], true)).toBe('Trabajo general: Lote 3');
    expect(enviada(dia)).toMatchObject({ dondeTexto: 'Lote 3' });
  });

  it('el «Trabajo general» que se escogió se propone, no pregunta y vuelve a viajar como escogido', () => {
    const pantalla = { ...pantallaDePrueba(), formas: [EN_SIEMBRA], siembras: [MAIZ] };
    pantalla.tarjetas[0]!.general = true;

    const dia = edicion.diaPropuesto(pantalla);

    expect(dia.tarjetas[0]!.faltaElLugar).toBeUndefined();
    expect(queImpideGuardar({ dia, formas })).toBeNull();
    expect(enviada(dia)).toMatchObject({ general: true });
  });

  it('solo cuenta como escogido lo que se toca entre las siembras, y el borrador lo conserva', () => {
    const pantalla = { ...pantallaDePrueba(), formas: [EN_SIEMBRA], siembras: [MAIZ] };
    const dia = edicion.diaPropuesto(pantalla);
    const tarjeta = dia.tarjetas[0]!;
    expect(enviada(dia)).not.toHaveProperty('general');

    elegirSiembra(tarjeta, null);
    expect(enviada(dia)).toMatchObject({ general: true });
    expect(lugarDelBorrador(enviada(dia)!)).toEqual({ general: true });

    elegirSiembra(tarjeta, 'maiz');
    expect(enviada(dia)).not.toHaveProperty('general');

    dejarSinSiembra(tarjeta);
    expect(enviada(dia)).not.toHaveProperty('general');
    expect(enviada(dia)).not.toHaveProperty('lugar');
  });

  it('sin siembras donde anotar no se arrastra lo que antes se había escogido', () => {
    const pantalla = { ...pantallaDePrueba(), formas: [EN_SIEMBRA] };
    pantalla.tarjetas[0]!.general = true;

    expect(enviada(edicion.diaPropuesto(pantalla))).not.toHaveProperty('general');
  });

  it('sin siembras abiertas, o si la labor no se anota en ellas, la propuesta no pregunta dónde', () => {
    const sinSiembras = edicion.diaPropuesto({ ...pantallaDePrueba(), formas: [EN_SIEMBRA] });
    const otraLabor = edicion.diaPropuesto({ ...pantallaDePrueba(), siembras: [MAIZ] });

    expect(sinSiembras.tarjetas[0]!.faltaElLugar).toBeUndefined();
    expect(otraLabor.tarjetas[0]!.faltaElLugar).toBeUndefined();
    expect(textoDelLugar(otraLabor.tarjetas[0]!, [MAIZ])).toBe('Lote 3');
  });

  it('la tarjeta dice «Trabajo general» donde se pudo elegir una siembra', () => {
    const { tarjeta } = nuevaLabor([MAIZ, PAPAYA]);
    elegirSiembra(tarjeta, null);

    expect(textoDelLugar(tarjeta, [MAIZ, PAPAYA], true)).toBe('Trabajo general');
    expect(textoDelLugar(tarjeta, [], true)).toBe('');
  });

  it('el borrador guarda el lugar, y también que todavía falta decirlo', () => {
    const elegido = nuevaLabor([MAIZ]).dia;
    const sinElegir = nuevaLabor([MAIZ, PAPAYA]).dia;
    const pantalla = { ...pantallaDePrueba(), formas: [EN_SIEMBRA] };
    const releer = (dia: edicion.DiaEnEdicion) =>
      diaDelBorrador(pantalla, contenidoDeBorrador(dia, formas)).tarjetas[0]!;

    expect(releer(elegido).lugar).toEqual(lugar);
    expect(releer(sinElegir).faltaElLugar).toBe(true);
  });
});

describe('una siembra ya cerrada', () => {
  it('se ofrece diciendo desde cuándo está cerrada', () => {
    const [opcion] = opcionesDeSiembra([{ ...siembra('t', 'Tabaco'), cerradaEl: '2026-03-15' }]);

    expect(opcion?.nombre).toBe('Tabaco (cerrada el 15/03/2026)');
  });
});
