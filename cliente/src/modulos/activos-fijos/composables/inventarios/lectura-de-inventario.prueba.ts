import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { apiInventarios, type Inventario, type LineaDeInventario } from '../../servicios/inventarios.api';
import { usarLecturaDeInventario } from './usar-lectura-de-inventario';

const linea = (activoId: string, codigo: string): LineaDeInventario => ({
  activoId,
  codigo,
  descripcion: codigo,
  resultado: 'pendiente',
  localidadEncontradaId: null,
  localidadEncontradaNombre: null,
  estadoFisico: null,
  observacion: null,
  contadoEn: null,
  leidoPorQr: false,
  cantidadEsperada: 1,
  cantidadEncontrada: null,
});

const conteo = { esperados: 2, pendientes: 2, encontrados: 0, noEncontrados: 0, enOtraUbicacion: 0, sobrantes: 0 };

function inventarioDePrueba(): Inventario {
  return {
    id: 'i1',
    numero: 1,
    anioDeNumero: 2027,
    localidadId: null,
    localidadNombre: null,
    fechaDeInicio: '2027-03-01',
    estado: 'en_curso',
    participantes: 'Ana',
    observaciones: null,
    cerradoEn: null,
    anuladoEn: null,
    motivoDeAnulacion: null,
    conteo,
    lineas: [linea('a1', 'AF-A'), linea('b1', 'AF-B')],
    sobrantes: [],
    propuestas: [],
  };
}

const respuestaDe = (activoId: string) => ({
  tipo: 'linea' as const,
  linea: { ...linea(activoId, activoId), resultado: 'encontrado' as const },
  conteo,
});

beforeEach(() => setActivePinia(createPinia()));

describe('dos lecturas seguidas con la primera en camino', () => {
  it('anota las dos, en orden, y deja la lista con las dos contadas', async () => {
    let soltarA: () => void = () => undefined;
    const enviados: string[] = [];
    vi.spyOn(apiInventarios, 'contar').mockImplementation(async (_id, datos) => {
      const codigo = String(datos.activoId);
      enviados.push(codigo);
      if (codigo === 'a1') await new Promise<void>((resolver) => (soltarA = resolver));
      return respuestaDe(codigo);
    });
    const inventario = ref<Inventario | null>(inventarioDePrueba());
    const lectura = usarLecturaDeInventario(inventario);

    const primera = lectura.leer('AF-A', true);
    await vi.waitFor(() => expect(lectura.enviando.value).toBe(true));
    const segunda = lectura.leer('AF-B', true);
    expect(enviados).toEqual(['a1']);

    soltarA();
    await Promise.all([primera, segunda]);
    await vi.waitFor(() => expect(enviados).toEqual(['a1', 'b1']));
    await vi.waitFor(() => expect(lectura.enviando.value).toBe(false));

    expect(inventario.value?.lineas.map((l) => l.resultado)).toEqual(['encontrado', 'encontrado']);
    expect(lectura.ultima.value?.esAviso).toBe(false);
    expect(lectura.linea.value).toBeNull();
  });

  it('«Volver a contar» en camino no se pierde ni borra el formulario al llegar la respuesta', async () => {
    let soltarA: () => void = () => undefined;
    vi.spyOn(apiInventarios, 'contar').mockImplementation(async (_id, datos) => {
      await new Promise<void>((resolver) => (soltarA = resolver));
      return respuestaDe(String(datos.activoId));
    });
    const inventario = ref<Inventario | null>(inventarioDePrueba());
    const lectura = usarLecturaDeInventario(inventario);

    const primera = lectura.leer('AF-A', true);
    await vi.waitFor(() => expect(lectura.enviando.value).toBe(true));
    const pedido = lectura.contarLinea(inventario.value!.lineas[1]!);
    soltarA();
    await Promise.all([primera, pedido]);

    expect(lectura.linea.value?.activoId).toBe('b1');
    expect(inventario.value?.lineas[0]?.resultado).toBe('encontrado');
  });
});
