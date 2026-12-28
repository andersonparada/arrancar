import { createPinia } from 'pinia';
import { createRenderer, defineComponent, h } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import { apiCabezas, type LibroDeLote } from '../../servicios/cabezas.api';
import { apiLotes, type FichaDeLote, type LoteEnLista } from '../../servicios/lotes.api';
import { usarMuertesDelDia } from './usar-muertes-del-dia';

/** Un renderizador sin DOM: basta para que el composable se monte como en la pantalla. */
const { createApp } = createRenderer<{ id: number }, { id: number }>({
  patchProp: () => undefined,
  insert: () => undefined,
  remove: () => undefined,
  createElement: () => ({ id: 0 }),
  createText: () => ({ id: 0 }),
  createComment: () => ({ id: 0 }),
  setText: () => undefined,
  setElementText: () => undefined,
  parentNode: () => null,
  nextSibling: () => null,
});

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));
const LOTE = { id: 'l1', nombre: 'Galera', cabezas: 20, manejo: 'por_cabezas', estado: 'abierto' };

/** Cada vez que se pide el saldo queda pendiente, como con mala señal: la prueba decide cuándo llega. */
function saldosLentos() {
  const pendientes: (() => void)[] = [];
  vi.spyOn(apiLotes, 'obtener').mockImplementation(
    () =>
      new Promise((resolver) => {
        pendientes.push(() => resolver({ saldos: [{ categoria: 'oveja', cabezas: 20 }] } as FichaDeLote));
      }),
  );
  return async () => {
    pendientes.shift()?.();
    await esperar();
  };
}

async function montar(lotes: object[] = [LOTE]) {
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({
    permisos: ['ganaderia.lotes.ver'],
    configuracion: { 'ganaderia.especies.habilitadas': ['ovino'] },
  } as unknown as ResumenSesion);
  vi.spyOn(apiLotes, 'listar').mockResolvedValue(lotes as LoteEnLista[]);
  const pinia = createPinia();
  await usarSesion(pinia).cargar();
  let usado!: ReturnType<typeof usarMuertesDelDia>;
  const Componente = defineComponent({
    setup() {
      usado = usarMuertesDelDia(null);
      return () => h('muertes');
    },
  });
  createApp(Componente).use(pinia).mount({ id: 1 });
  await esperar();
  return usado;
}

describe('muertes del día con el saldo que llega tarde', () => {
  it('no borra lo escrito: solo pone la única categoría, también después de guardar', async () => {
    const llegaElSaldo = saldosLentos();
    const anotar = vi.spyOn(apiCabezas, 'muertes').mockResolvedValue({} as LibroDeLote);
    const m = await montar();

    m.edicion.value.muertes = '12';
    await llegaElSaldo();
    expect(m.edicion.value).toMatchObject({ muertes: '12', categoria: 'oveja' });

    const guardado = m.guardar();
    await esperar();
    expect(anotar).toHaveBeenCalledWith('l1', expect.objectContaining({ muertes: 12, categoria: 'oveja' }));
    expect(m.edicion.value.muertes).toBe('');
    m.edicion.value.muertes = '3';
    await llegaElSaldo();
    await guardado;

    expect(m.edicion.value).toMatchObject({ muertes: '3', categoria: 'oveja' });
  });
});

describe('cuando no se puede anotar ninguna muerte sin causa', () => {
  it('pide la causa desde el inicio, antes del primer Guardar', async () => {
    const ficha = { saldos: [{ categoria: 'oveja', cabezas: 20 }], muertesSinCausa: { quedanHoy: 0, nunca: true } };
    vi.spyOn(apiLotes, 'obtener').mockResolvedValue(ficha as FichaDeLote);
    const anotar = vi.spyOn(apiCabezas, 'muertes').mockClear();
    const m = await montar();

    expect(m.edicion.value.pideCausa).toBe(true);
    expect(m.aviso.value).toContain('lleva su causa');
    m.edicion.value.muertes = '1';
    await m.guardar();

    expect(anotar).not.toHaveBeenCalled();
    expect(m.errores.value.causa).toBe('Elija de qué murieron.');
  });
});

describe('los lotes que se ofrecen', () => {
  it('no se listan los que no tienen cabezas, y el único que queda se elige solo', async () => {
    vi.spyOn(apiLotes, 'obtener').mockResolvedValue({ saldos: [] } as unknown as FichaDeLote);
    const m = await montar([{ ...LOTE, id: 'vacio', nombre: 'Vendido', cabezas: 0 }, LOTE]);
    await esperar();

    expect(m.lotesDelDia.value.map((lote) => lote.id)).toEqual(['l1']);
    expect(m.loteId.value).toBe('l1');
  });

  it('en un día anterior a que el lote empezara, tampoco', async () => {
    vi.spyOn(apiLotes, 'obtener').mockResolvedValue({ saldos: [] } as unknown as FichaDeLote);
    const m = await montar([{ ...LOTE, fechaDeInicio: '2026-02-01' }]);

    m.edicion.value.fecha = '2026-01-15';

    expect(m.lotesDelDia.value).toEqual([]);
  });
});
