import { ref } from 'vue';
import { describe, expect, it } from 'vitest';
import { cargadorDeConsulta, type EstadoDeConsulta } from './cargador-de-consulta';

const estadoNuevo = (): EstadoDeConsulta<string> => ({
  datos: ref(null),
  cargando: ref(false),
  errorDeConsulta: ref(''),
});
const sinError = () => undefined;

describe('cargadorDeConsulta', () => {
  it('guarda lo que responde el servidor', async () => {
    const estado = estadoNuevo();
    const opciones = { errorDelFiltro: sinError, pedir: async () => 'listo', mensajeDeFallo: 'x' };
    await cargadorDeConsulta({}, estado, opciones)();
    expect(estado.datos.value).toBe('listo');
    expect(estado.cargando.value).toBe(false);
  });

  it('si falla borra lo anterior y muestra el mensaje', async () => {
    const estado = estadoNuevo();
    estado.datos.value = 'viejo';
    await cargadorDeConsulta({}, estado, {
      errorDelFiltro: sinError,
      pedir: () => Promise.reject(new Error('Sin conexión')),
      mensajeDeFallo: 'x',
    })();
    expect(estado.datos.value).toBeNull();
    expect(estado.errorDeConsulta.value).toBe('Sin conexión');
  });

  it('usa el mensaje de respaldo si el fallo no trae uno', async () => {
    const estado = estadoNuevo();
    await cargadorDeConsulta({}, estado, {
      errorDelFiltro: sinError,
      pedir: () => Promise.reject('raro'),
      mensajeDeFallo: 'No se pudo.',
    })();
    expect(estado.errorDeConsulta.value).toBe('No se pudo.');
  });

  it('con un filtro inválido borra lo anterior y no pide nada', async () => {
    const estado = estadoNuevo();
    estado.datos.value = 'viejo';
    let pedidos = 0;
    await cargadorDeConsulta({}, estado, {
      errorDelFiltro: () => 'Corrija',
      pedir: async () => (pedidos++, 'x'),
      mensajeDeFallo: 'x',
    })();
    expect(estado.datos.value).toBeNull();
    expect(pedidos).toBe(0);
  });

  it('descarta el error de una consulta que ya quedó vieja', async () => {
    const estado = estadoNuevo();
    let fallar: (e: Error) => void = () => undefined;
    const lenta = new Promise<string>((_, rechazar) => (fallar = rechazar));
    let pedidos = 0;
    const cargar = cargadorDeConsulta({}, estado, {
      errorDelFiltro: sinError,
      pedir: () => (++pedidos === 1 ? lenta : Promise.resolve('nuevo')),
      mensajeDeFallo: 'x',
    });
    const primera = cargar();
    await cargar();
    fallar(new Error('tarde'));
    await primera;
    expect(estado.errorDeConsulta.value).toBe('');
    expect(estado.datos.value).toBe('nuevo');
  });
});
