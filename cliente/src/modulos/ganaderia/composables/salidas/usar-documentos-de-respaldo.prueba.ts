import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDocumentosDeRespaldo } from '../../servicios/documentos-de-respaldo.api';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';

const PAPEL = { id: 'd1', clase: 'otro' as const, numero: '7', fecha: '2026-01-01', emitidoPor: 'Notario' };

const FOTO = new File(['x'], 'guia.jpg', { type: 'image/jpeg' });

/** Una promesa que la prueba resuelve cuando quiere: hace de la señal lenta. */
function pendiente<T>() {
  let resolver!: (valor: T) => void;
  let fallar!: (causa: Error) => void;
  const promesa = new Promise<T>((si, no) => ([resolver, fallar] = [si, no]));
  return { promesa, resolver, fallar };
}

/** Deja correr lo que ya puede avanzar. */
const avanzar = () => new Promise((listo) => setTimeout(listo));

const creado = (id: string) => ({ ...PAPEL, id, archivoId: null });

function llenar(controlador: ReturnType<typeof usarDocumentosDeRespaldo>, archivo: File | null) {
  controlador.abrir();
  controlador.edicion.value = { ...controlador.edicion.value, ...PAPEL, archivo };
}

describe('agregar un papel con su archivo', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('crea el papel y sube el archivo a ese papel', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue({ ...PAPEL, archivoId: null });
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockResolvedValue({} as never);
    const controlador = usarDocumentosDeRespaldo(
      'traslado',
      () => 't1',
      async () => {},
    );
    const archivo = new File(['x'], 'guia.jpg', { type: 'image/jpeg' });
    llenar(controlador, archivo);
    await controlador.guardar();
    expect(subir).toHaveBeenCalledWith('traslado', { id: 't1', documentoId: 'd1' }, archivo);
  });

  it('sin archivo solo crea el papel', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue({ ...PAPEL, archivoId: null });
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo');
    const controlador = usarDocumentosDeRespaldo(
      'baja',
      () => 'b1',
      async () => {},
    );
    llenar(controlador, null);
    await controlador.guardar();
    expect(subir).not.toHaveBeenCalled();
  });
});

describe('agregar un papel con mala señal', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('deja la ventana abierta y cargando hasta que sube la foto, sin admitir un segundo envío', async () => {
    const agregar = vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue(creado('d1'));
    const viaje = pendiente<never>();
    vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockReturnValue(viaje.promesa);
    const controlador = usarDocumentosDeRespaldo(
      'venta',
      () => 'v1',
      async () => {},
    );
    llenar(controlador, FOTO);
    const guardado = controlador.guardar();
    await avanzar();
    await controlador.guardar();
    expect([controlador.edicion.value.abierta, controlador.enviando.value]).toEqual([true, true]);
    expect(agregar).toHaveBeenCalledOnce();
    viaje.resolver(undefined as never);
    await guardado;
    expect([controlador.edicion.value.abierta, controlador.enviando.value]).toEqual([false, false]);
  });

  it('dos papeles seguidos: la segunda foto espera su turno y no se pierde', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar')
      .mockResolvedValueOnce(creado('d1'))
      .mockResolvedValueOnce(creado('d2'));
    const primera = pendiente<never>();
    const subir = vi
      .spyOn(apiDocumentosDeRespaldo, 'subirArchivo')
      .mockReturnValueOnce(primera.promesa)
      .mockResolvedValue({} as never);
    const controlador = usarDocumentosDeRespaldo(
      'venta',
      () => 'v1',
      async () => {},
    );
    llenar(controlador, FOTO);
    const uno = controlador.guardar();
    await avanzar();
    llenar(controlador, FOTO);
    const dos = controlador.guardar();
    await avanzar();
    expect(subir).toHaveBeenCalledOnce();
    primera.resolver(undefined as never);
    await Promise.all([uno, dos]);
    expect(subir).toHaveBeenLastCalledWith('venta', { id: 'v1', documentoId: 'd2' }, FOTO);
    expect(controlador.edicion.value.abierta).toBe(false);
  });

  it('terminar el primer envío no cierra la ventana del papel que se está escribiendo', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue(creado('d1'));
    const viaje = pendiente<never>();
    vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockReturnValue(viaje.promesa);
    const controlador = usarDocumentosDeRespaldo(
      'venta',
      () => 'v1',
      async () => {},
    );
    llenar(controlador, FOTO);
    const guardado = controlador.guardar();
    await avanzar();
    controlador.abrir();
    expect(controlador.enviando.value).toBe(false);
    viaje.resolver(undefined as never);
    await guardado;
    expect(controlador.edicion.value.abierta).toBe(true);
  });

  it('sube al registro en que se agregó aunque la pantalla ya muestre otro', async () => {
    const alta = pendiente<ReturnType<typeof creado>>();
    const agregar = vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockReturnValue(alta.promesa);
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockResolvedValue({} as never);
    let baja = 'b1';
    const controlador = usarDocumentosDeRespaldo(
      'baja',
      () => baja,
      async () => {},
    );
    llenar(controlador, FOTO);
    const guardado = controlador.guardar();
    baja = 'b2';
    alta.resolver(creado('d1'));
    await guardado;
    expect(agregar).toHaveBeenCalledWith('baja', 'b1', expect.anything());
    expect(subir).toHaveBeenCalledWith('baja', { id: 'b1', documentoId: 'd1' }, FOTO);
  });

  it('una foto en fila conserva su dueño aunque se cierren los papeles', async () => {
    const primera = pendiente<never>();
    const subir = vi
      .spyOn(apiDocumentosDeRespaldo, 'subirArchivo')
      .mockReturnValueOnce(primera.promesa)
      .mockResolvedValue({} as never);
    let traslado = 't1';
    const controlador = usarDocumentosDeRespaldo(
      'traslado',
      () => traslado,
      async () => {},
    );
    const envios = [controlador.subirArchivo('d1', FOTO), controlador.subirArchivo('d2', FOTO)];
    traslado = '';
    primera.resolver(undefined as never);
    await Promise.all(envios);
    expect(subir).toHaveBeenLastCalledWith('traslado', { id: 't1', documentoId: 'd2' }, FOTO);
  });

  it('si la foto falla, dice que el papel quedó guardado y desde dónde subirla', async () => {
    vi.spyOn(apiDocumentosDeRespaldo, 'agregar').mockResolvedValue(creado('d1'));
    vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockRejectedValue(new Error('Sin conexión.'));
    const error = vi.spyOn(usarAvisos(), 'error');
    const controlador = usarDocumentosDeRespaldo(
      'baja',
      () => 'b1',
      async () => {},
    );
    llenar(controlador, FOTO);
    await controlador.guardar();
    expect(error).toHaveBeenCalledWith(
      'El papel «Otro papel 7» quedó guardado sin su foto; súbala desde su ficha. Sin conexión.',
    );
    expect(controlador.edicion.value.abierta).toBe(false);
  });
});

describe('reemplazar o quitar un papel con archivo', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  const controladorDe = () =>
    usarDocumentosDeRespaldo(
      'venta',
      () => 'v1',
      async () => {},
    );
  const conArchivo = { ...PAPEL, archivoId: 'a1' };

  it('pide confirmar antes de reemplazar y sin confirmación no sube nada', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockResolvedValue({} as never);
    await controladorDe().cambiarArchivo(conArchivo, FOTO);
    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({
        mensaje: 'Este papel ya tiene un archivo. Si lo reemplaza, el anterior se borra y no se puede recuperar.',
        textoConfirmar: 'Reemplazar',
      }),
    );
    expect(subir).not.toHaveBeenCalled();
    confirmar.mockResolvedValue(true);
    await controladorDe().cambiarArchivo(conArchivo, FOTO);
    expect(subir).toHaveBeenCalledWith('venta', { id: 'v1', documentoId: 'd1' }, FOTO);
  });

  it('el primer archivo se sube sin preguntar', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar');
    const subir = vi.spyOn(apiDocumentosDeRespaldo, 'subirArchivo').mockResolvedValue({} as never);
    await controladorDe().cambiarArchivo(creado('d1'), FOTO);
    expect(confirmar).not.toHaveBeenCalled();
    expect(subir).toHaveBeenCalledOnce();
  });

  it('al quitar avisa del archivo solo si lo tiene', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const aviso = 'También se borra su foto o PDF, y no se puede recuperar.';
    await controladorDe().quitar(conArchivo);
    await controladorDe().quitar(creado('d1'));
    expect(confirmar.mock.calls[0]![0].mensaje).toContain(aviso);
    expect(confirmar.mock.calls[1]![0].mensaje).not.toContain(aviso);
  });
});
