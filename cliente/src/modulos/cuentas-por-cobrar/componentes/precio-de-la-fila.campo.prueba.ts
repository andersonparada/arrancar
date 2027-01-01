import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, reactive } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  avisar,
  desmontarCampos,
  montarCampo,
  teclearPocoAPoco,
  textoEnPantalla,
  type CampoFalso,
} from '@/modulos/core/componentes/campo.soporte';
import { apiSesion } from '@/modulos/core/servicios/sesion.api';
import type { LineaDelCarrito } from '../composables/edicion-de-venta';
import PrecioDeLaFila from './PrecioDeLaFila.vue';

beforeAll(async () => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
  setActivePinia(createPinia());
  const permisos = ['cuentas-por-cobrar.ventas.escribir-precio'];
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ permisos, modulosActivos: [], configuracion: {} } as never);
  await usarSesion().cargar();
});
afterEach(desmontarCampos);
afterAll(() => (vi.unstubAllGlobals(), vi.restoreAllMocks()));

function montar(datos: Partial<LineaDelCarrito>, detalle?: { partes: []; aviso: null; unidad: string }) {
  const linea = reactive({ productoId: 'r', nombre: 'Res', precioEnCentavos: 500_000, cantidad: '1', ...datos });
  const escritos: string[] = [];
  const nodos: CampoFalso[] = [];
  const poner = (texto: string) => void (escritos.push(texto), (linea.precioEscrito = texto));
  const [campo] = montarCampo(
    { render: () => h(PrecioDeLaFila, { linea: linea as LineaDelCarrito, detalle, onPrecio: poner }) },
    [],
    nodos,
  );
  if (campo) Object.assign(campo, { select: () => undefined });
  return { campo: campo!, escritos, texto: () => textoEnPantalla(nodos) };
}

describe('el precio pactado mientras se escribe', () => {
  it('cuenta en cada tecla sin perder lo escrito, y avisa hasta dejar la casilla', async () => {
    const { campo, escritos, texto } = montar({ pactado: true });
    avisar(campo, 'focus');

    await teclearPocoAPoco(campo, '4000');

    expect(escritos).toEqual(['4', '40', '400', '4000']);
    expect(campo.value).toBe('4000');
    expect(texto()).not.toContain('debajo del menor precio');

    avisar(campo, 'blur');
    await nextTick();

    expect(texto()).toContain('debajo del menor precio');
  });

  it('el precio normal sigue contando al dejar la casilla', async () => {
    const { campo, escritos } = montar({});
    avisar(campo, 'focus');

    await teclearPocoAPoco(campo, '90');

    expect(escritos).toEqual([]);
  });
});

describe('sin casilla de precio', () => {
  const unidad = (simbolo: string) => ({ partes: [] as [], aviso: null, unidad: simbolo });

  it('lo que se vende por libra lo dice; lo de pieza, «cada uno»', () => {
    const enCombo = { esCombo: true as const };

    expect(montar(enCombo, unidad('lb')).texto()).toContain('por lb');
    expect(montar(enCombo, unidad('u')).texto()).toContain('cada uno');
    expect(montar(enCombo).texto()).toContain('cada uno');
  });
});
