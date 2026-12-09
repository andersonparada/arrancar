import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { AnimalParaPesar, PesadaCapturada } from './captura-de-manga';
import { usarAnimalEnTurno } from './usar-animal-en-turno';

vi.mock('../../servicios/pesajes.api', () => ({
  apiPesajes: { historialDelAnimal: vi.fn().mockResolvedValue({ pesajes: [], gananciaRecienteKg: null }) },
}));

const pinta: AnimalParaPesar = { id: 'a', arete: '0123', nombre: 'Pinta' };
const sinPesar: PesadaCapturada[] = [];
const pesada: PesadaCapturada = { pesajeId: 'p', animalId: 'a', rotulo: '0123', pesoKg: 400 };

beforeEach(() => setActivePinia(createPinia()));

describe('animal en turno de la manga', () => {
  it('elegir deja el rótulo escrito y el animal elegido', async () => {
    const turno = usarAnimalEnTurno(ref(sinPesar), (kilos) => `${kilos} kg`);
    expect(turno.elegir(pinta)).toBe(true);
    await nextTick();
    expect(turno.texto.value).toBe('0123 · Pinta');
    expect(turno.elegido.value?.id).toBe('a');
  });

  it('un animal ya pesado en la manga no se elige y dice cómo corregirlo', () => {
    const turno = usarAnimalEnTurno(ref([pesada]), (kilos) => `${kilos} kg`);
    expect(turno.elegir(pinta)).toBe(false);
    expect(turno.elegido.value).toBeNull();
    expect(turno.aviso.value).toMatch(/ya se pesó.*400 kg.*Deshacer/);
  });

  it('cambiar lo escrito suelta al animal elegido', async () => {
    const turno = usarAnimalEnTurno(ref(sinPesar), (kilos) => `${kilos} kg`);
    turno.elegir(pinta);
    await nextTick();
    turno.texto.value = '0124';
    await nextTick();
    expect(turno.elegido.value).toBeNull();
  });

  it('cada elección tiene su clave de captura y limpiar deja todo vacío', () => {
    const turno = usarAnimalEnTurno(ref(sinPesar), (kilos) => `${kilos} kg`);
    const primera = turno.clave();
    turno.elegir(pinta);
    expect(turno.clave()).not.toBe(primera);
    turno.limpiar();
    expect(turno.texto.value).toBe('');
    expect(turno.elegido.value).toBeNull();
  });
});
