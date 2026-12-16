import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiPlataforma, type CuentaPlataforma, type EstadoDeAlta } from '../../servicios/plataforma.api';
import { usarGuiaDeAlta } from './usar-guia-de-alta';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const cuenta = (id: string): CuentaPlataforma => ({ id, nombre: id, activa: true, totalEmpresas: 1, creadoEn: '' });
const estadoDe = (empresaId: string): EstadoDeAlta => ({
  modulos: [],
  empresas: [{ empresaId, requeridas: [] }],
  contacto: { propio: false, general: false },
  instalacion: [],
});

describe('abrir la guía de alta', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('descarta la respuesta tardía de una cuenta que ya no es la abierta', async () => {
    let responderA: (estado: EstadoDeAlta) => void = () => undefined;
    vi.spyOn(apiPlataforma, 'estadoDeAlta').mockImplementation((id) =>
      id === 'a' ? new Promise((resolver) => (responderA = resolver)) : Promise.resolve(estadoDe('empresa-b')),
    );
    const guia = usarGuiaDeAlta();

    const abriendoA = guia.abrir(cuenta('a'));
    await guia.abrir(cuenta('b'));
    responderA(estadoDe('empresa-a'));
    await abriendoA;

    expect(guia.cuenta.value?.id).toBe('b');
    expect(guia.vista.value?.empresas.map((e) => e.empresaId)).toEqual(['empresa-b']);
    expect(guia.cargando.value).toBe(false);
  });
});
