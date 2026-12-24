import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, nextTick, ref } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import * as edicion from './edicion-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';
import { usarBorradorDelDia } from './usar-borrador-del-dia';
import { usarDiaDeCuadrilla } from './usar-dia-de-cuadrilla';
import { usarEnvioDelDia } from './usar-envio-del-dia';

const sinSenal = () => Promise.reject(new Error('Sin conexión'));
const guardado = () => Promise.resolve({ guardadoEn: '2027-01-12T17:40:00Z' });
const alDia = async () => {
  for (let i = 0; i < 10; i++) await nextTick();
  await new Promise((listo) => setTimeout(listo, 0));
};

let ambito = effectScope();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  ambito = effectScope();
});
afterEach(() => {
  ambito.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function conLaPantallaAbierta() {
  const estado = {
    pantalla: ref(null as ReturnType<typeof pantallaDePrueba> | null),
    dia: ref(edicion.diaVacio()),
    formas: computed(() => porId([CORTE, LIMPIA, RIEGO])),
  };
  const borrador = ambito.run(() => usarBorradorDelDia(estado))!;
  const envio = ambito.run(() => usarEnvioDelDia(estado, borrador))!;
  estado.dia.value = edicion.diaPropuesto(pantallaDePrueba());
  estado.pantalla.value = pantallaDePrueba();
  await alDia();
  return { estado, borrador, envio };
}

describe('el borrador cuando se corta la señal', () => {
  it('si no se pudo guardar el día, lo escrito sigue pendiente y se manda al volver la señal', async () => {
    const borradores = vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(sinSenal);
    vi.spyOn(apiDiasDeCuadrilla, 'guardar').mockImplementation(sinSenal);
    const { estado, borrador, envio } = await conLaPantallaAbierta();
    estado.dia.value.tarjetas[0]!.dondeTexto = 'Lote 9';

    await envio.guardar();
    expect(envio.resultado.value).toBeNull();
    borradores.mockImplementation(guardado);

    expect(await borrador.guardarAhora()).toBe(true);
    expect(borradores).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ tarjetas: [expect.objectContaining({ dondeTexto: 'Lote 9' })] }),
      null,
    );
  });

  it('antes de dejar el día pregunta, y si se cancela se queda', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(sinSenal);
    const { estado, borrador } = await conLaPantallaAbierta();
    estado.dia.value.tarjetas[0]!.dondeTexto = 'Lote 9';

    const dejar = borrador.dejar();
    await alDia();
    expect(usarAvisos().confirmacion?.titulo).toBe('No se pudo guardar lo escrito');
    usarAvisos().responderConfirmacion(false);

    expect(await dejar).toBe(false);
  });
});

describe('el guardado del día', () => {
  it('con «nadie trabajó» el resultado no habla de labores', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(guardado);
    vi.spyOn(apiDiasDeCuadrilla, 'guardar').mockResolvedValue({ diaId: 'd', version: 1, avisos: [] });
    const { estado, envio } = await conLaPantallaAbierta();
    estado.dia.value.nadieTrabajo = true;

    await envio.guardar();

    expect(envio.resultado.value?.sumas).toEqual(['Nadie trabajó']);
  });

  it('si la pantalla cambió mientras se guardaba, la respuesta se descarta', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(guardado);
    let responder = (): void => undefined;
    vi.spyOn(apiDiasDeCuadrilla, 'guardar').mockImplementation(
      () => new Promise((listo) => (responder = () => listo({ diaId: 'd', version: 1, avisos: [] }))),
    );
    const { estado, envio } = await conLaPantallaAbierta();

    const enviado = envio.guardar();
    await alDia();
    expect(envio.guardando.value).toBe(true);
    estado.pantalla.value = null;
    await alDia();
    responder();
    await enviado;

    expect(envio.resultado.value).toBeNull();
    expect(envio.guardando.value).toBe(false);
  });

  it('a la persona nueva sin sexo no la deja mandar y dice qué le falta', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(guardado);
    const guardar = vi.spyOn(apiDiasDeCuadrilla, 'guardar');
    const { estado, envio } = await conLaPantallaAbierta();
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(estado.dia.value, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });

    await envio.guardar();

    expect(envio.impide.value).toContain('Carlos: faltan el apellido, el sexo');
    expect(guardar).not.toHaveBeenCalled();
  });

  it('el rechazo de la ficha de una persona nueva se dice en la barra, además de en su casilla', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(guardado);
    vi.spyOn(apiDiasDeCuadrilla, 'posiblesDuplicados').mockResolvedValue({ posibles: [false] });
    const guardar = vi.spyOn(apiDiasDeCuadrilla, 'guardar');
    const { estado, envio } = await conLaPantallaAbierta();
    const vecindad = { departamentoCodigo: '05', municipioCodigo: '01' };
    edicion.agregarNueva(estado.dia.value, { nombres: 'Carlos', vecindad, horasDeJornada: 8 });
    Object.assign(estado.dia.value.personas.at(-1)!.nueva!, {
      apellidos: 'Pérez',
      sexo: 'M',
      declaraMayoriaDeEdad: true,
    });
    await alDia();
    // Viaja por nombre: «ana», «beto», «Carlos Pérez».
    const posicion = 2;
    guardar.mockRejectedValue(
      new ErrorApi(400, {
        codigo: 'datos_invalidos',
        mensaje: 'Datos inválidos',
        detalles: [{ campo: `personas.${posicion}.personaNueva.dpi`, mensaje: 'Ese DPI no vale.' }],
      }),
    );

    await envio.guardar();

    expect(envio.rechazos.value).toEqual(['Carlos Pérez: Ese DPI no vale. Revise su ficha, arriba.']);
    expect(envio.erroresDeAltas.value).toEqual({ 'personas.0.dpi': 'Ese DPI no vale.' });
  });

  it('un rechazo sin casilla se ve en la barra hasta que se corrige', async () => {
    vi.spyOn(apiDiasDeCuadrilla, 'guardarBorrador').mockImplementation(guardado);
    vi.spyOn(apiDiasDeCuadrilla, 'guardar').mockRejectedValue(
      new ErrorApi(400, {
        codigo: 'datos_invalidos',
        mensaje: 'Datos inválidos',
        detalles: [{ campo: 'personas.0.horasExtra', mensaje: 'Mal.' }],
      }),
    );
    const { estado, envio } = await conLaPantallaAbierta();

    await envio.guardar();
    expect(envio.rechazos.value).toEqual(['ana: Mal.']);
    estado.dia.value.personas[0]!.horasExtra = '1';
    await alDia();

    expect(envio.rechazos.value).toEqual([]);
  });
});

describe('cambiar de día', () => {
  const cuadrilla = {
    id: 'cuadrilla',
    nombre: 'La uno',
    localidadId: 'finca',
    localidadNombre: 'Finca',
    departamentoCodigo: null,
    municipioCodigo: null,
  };

  async function abrirElDia(antes: () => Promise<boolean>) {
    vi.spyOn(apiDiasDeCuadrilla, 'cuadrillas').mockResolvedValue([cuadrilla]);
    vi.spyOn(apiDiasDeCuadrilla, 'pantalla').mockImplementation(({ fecha }) =>
      Promise.resolve({ ...pantallaDePrueba(), fecha }),
    );
    const dia = ambito.run(() => usarDiaDeCuadrilla(antes))!;
    dia.fecha.value = '2027-01-12';
    await dia.recargarCuadrillas();
    await alDia();
    return dia;
  }

  it('si no se puede dejar lo escrito, la fecha vuelve y el día no se toca', async () => {
    let responder = (_seDeja: boolean): void => undefined;
    let preguntar = false;
    const antes = () => (preguntar ? new Promise<boolean>((listo) => (responder = listo)) : Promise.resolve(true));
    const dia = await abrirElDia(antes);
    const anotado = dia.dia.value;
    preguntar = true;

    dia.fecha.value = '2027-01-09';
    await nextTick();
    expect(dia.cargando.value).toBe(true);
    responder(false);
    await alDia();

    expect(dia.fecha.value).toBe('2027-01-12');
    expect(dia.dia.value).toBe(anotado);
    expect(dia.cargando.value).toBe(false);
  });

  it('dos cambios de fecha seguidos (las dos cifras del día) terminan en el último', async () => {
    const dia = await abrirElDia(() => Promise.resolve(true));
    const pendientes = new Map<string, () => void>();
    vi.mocked(apiDiasDeCuadrilla.pantalla).mockImplementation(
      ({ fecha }) => new Promise((listo) => pendientes.set(fecha, () => listo({ ...pantallaDePrueba(), fecha }))),
    );

    dia.fecha.value = '2027-01-01';
    await alDia();
    dia.fecha.value = '2027-01-10';
    await alDia();
    pendientes.get('2027-01-10')!();
    pendientes.get('2027-01-01')?.();
    await alDia();

    expect(dia.fecha.value).toBe('2027-01-10');
    expect(dia.pantalla.value?.fecha).toBe('2027-01-10');
    expect(dia.cargando.value).toBe(false);
  });

  it('la causa de todos se olvida cuando ya nadie está incompleto', async () => {
    const dia = await abrirElDia(() => Promise.resolve(true));
    edicion.alternarMedioDiaParaTodos(dia.dia.value);
    dia.dia.value.causaComun = 'lluvia';
    await alDia();
    edicion.alternarMedioDiaParaTodos(dia.dia.value);
    await alDia();

    expect(dia.dia.value.causaComun).toBeNull();
  });

  it('un fallo al traer las cuadrillas se distingue de no tener ninguna y se puede reintentar', async () => {
    const traer = vi.spyOn(apiDiasDeCuadrilla, 'cuadrillas').mockImplementation(sinSenal);
    const dia = ambito.run(() => usarDiaDeCuadrilla(() => Promise.resolve(true)))!;
    await dia.recargarCuadrillas();
    expect(dia.falloCuadrillas.value).toBe(true);

    traer.mockResolvedValue([cuadrilla]);
    await dia.recargarCuadrillas();
    expect(dia.falloCuadrillas.value).toBe(false);
  });
});
