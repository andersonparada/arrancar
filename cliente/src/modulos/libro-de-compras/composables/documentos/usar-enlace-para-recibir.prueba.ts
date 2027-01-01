import { effectScope, reactive } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { apiPorRecibirEnBodega } from '../../servicios/por-recibir.api';
import { usarEnlaceParaRecibir } from './usar-enlace-para-recibir';

type Respuesta = Awaited<ReturnType<typeof apiPorRecibirEnBodega.listar>>;
const con = (...ids: string[]) => ({ lineas: ids.map((documentoId) => ({ documentoId })) }) as Respuesta;
const asentar = () => new Promise((listo) => setTimeout(listo));

beforeEach(() => {
  setActivePinia(createPinia());
  const sesion = usarSesion();
  vi.spyOn(sesion, 'puede').mockReturnValue(true);
  vi.spyOn(sesion, 'moduloActivo').mockReturnValue(true);
});

describe('el enlace para recibir en bodega', () => {
  it('si la ficha cambia con la petición en curso, la respuesta vieja no gana', async () => {
    const respuestas: ((r: Respuesta) => void)[] = [];
    vi.spyOn(apiPorRecibirEnBodega, 'listar').mockImplementation(
      () => new Promise<Respuesta>((listo) => respuestas.push(listo)),
    );
    const ficha = reactive({
      ...{ id: 'una', estado: 'vigente', tipo: 'factura_pequeno_contribuyente', numero: '1' },
      lineas: [{ esInventario: true }],
    });
    const ruta = effectScope().run(() => usarEnlaceParaRecibir(() => ficha as unknown as FichaDeDocumento))!;
    Object.assign(ficha, { id: 'otra', numero: '2' });
    await asentar();

    respuestas[1]!(con());
    respuestas[0]!(con('una', 'otra'));
    await asentar();

    expect(respuestas).toHaveLength(2);
    expect(ruta.value).toBeNull();
  });
});
