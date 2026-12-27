import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Conteo } from '../../servicios/conteos.api';
import {
  detallesDeConteo,
  mensajeDeCierre,
  queFaltaParaCerrar,
  resumenDeDiferencia,
  rotuloDeDiferencia,
  textoDeDiferencia,
} from './textos-de-conteos';

const conteo: Conteo = {
  id: 'c1',
  localidadId: 'f1',
  localidadNombre: 'La Esperanza',
  fecha: '2026-06-30',
  alcance: 'finca',
  responsable: 'Marta',
  jornadaId: null,
  estado: 'abierto',
  cerradoEn: null,
  observaciones: null,
  anuladoEn: null,
  motivoDeAnulacion: null,
};

describe('textos de conteos', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('pone el signo a la diferencia', () => {
    expect(textoDeDiferencia(2)).toBe('+2');
    expect(textoDeDiferencia(-3)).toBe('-3');
    expect(textoDeDiferencia(0)).toBe('0');
  });

  it('resume el cierre con palabras', () => {
    expect(resumenDeDiferencia(10, null)).toBe('');
    expect(resumenDeDiferencia(10, 10)).toContain('Cuadra');
    expect(resumenDeDiferencia(10, 10, [{ diferencia: 2 }, { diferencia: -2 }])).toContain('se compensan');
    expect(resumenDeDiferencia(8, 10)).toContain('faltan 2');
    expect(resumenDeDiferencia(12, 10)).toContain('sobran 2');
  });

  it('muestra el motivo solo si se anuló', () => {
    expect(detallesDeConteo(conteo).map((d) => d.etiqueta)).not.toContain('Motivo de la anulación');
    const anulado = { ...conteo, estado: 'anulado' as const, motivoDeAnulacion: 'Fecha equivocada' };
    expect(detallesDeConteo(anulado).map((d) => d.etiqueta)).toContain('Motivo de la anulación');
  });

  it('cuenta los animales vistos solo si los hay', () => {
    const ficha = { ...conteo, lineas: [], animalesContados: 0, totalContadas: 5, totalEnSistema: null };
    expect(detallesDeConteo(ficha).map((d) => d.etiqueta)).not.toContain('Animales vistos por arete');
    expect(detallesDeConteo({ ...ficha, animalesContados: 4 }).map((d) => d.etiqueta)).toContain(
      'Animales vistos por arete',
    );
  });

  it('avisa al cerrar qué se compara en un conteo por potrero', () => {
    const ficha = { ...conteo, lineas: [], animalesContados: 0, totalContadas: 0, totalEnSistema: null };
    expect(mensajeDeCierre(ficha)).not.toContain('Sin potrero');
    expect(mensajeDeCierre({ ...ficha, alcance: 'potrero' })).toContain('Sin potrero');
  });

  it('dice qué falta para cerrar', () => {
    expect(queFaltaParaCerrar(true, 3)).toContain('Guarde');
    expect(queFaltaParaCerrar(false, 0)).toContain('Escriba');
    expect(queFaltaParaCerrar(false, 2)).toBe('');
  });
});

describe('rotuloDeDiferencia', () => {
  it('no repite el signo que ya dice la palabra', () => {
    expect(rotuloDeDiferencia('faltante', -3)).toBe('Faltan 3');
    expect(rotuloDeDiferencia('sobrante', 2)).toBe('Sobran 2');
    expect(rotuloDeDiferencia('cuadra', 0)).toBe('Cuadra');
  });
});
