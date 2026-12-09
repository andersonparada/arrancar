import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { AyudantesDeSanidad, auditadas } from './soporte/ayudantes-de-sanidad.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/controles-lecheros';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let s: AyudantesDeSanidad;

const control = (hembraId: string, cambios: Record<string, unknown> = {}) => ({
  hembraId,
  fecha: '2026-10-10',
  litros: '14.5',
  ...cambios,
});

/** Una vaca que recibió el producto con 3 días de retiro de leche el 1 de octubre: su leche está en retiro hasta el 4. */
async function vacaEnRetiro(): Promise<string> {
  const animalId = await s.nuevoAnimal();
  await s.aplicar(animalId);
  return animalId;
}

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Controles', usuario: 'propietariocontroles', modulos });
  s = new AyudantesDeSanidad(cuenta, await crearLocalidadDePrueba(cuenta.propietario, 'CTL-1'));
  s.productoId = await s.crearProducto({ nombre: 'Ivermectina' });
});

describe('control lechero apagado', () => {
  it('por omisión el control por hembra está apagado y no se registra', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, control(await s.nuevoAnimal()));

    expect(respuesta.cuerpo.error.codigo).toBe('control_lechero_apagado');
    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
  });
});

describe('control lechero encendido', () => {
  beforeAll(async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const clave = 'ganaderia.leche.control_por_vaca';
    const cambio = await entorno.soporte.put(`/api/configuracion/${clave}`, { nivel: 'empresa', valor: true });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);
  });

  it('registra, lista, trae, corrige y elimina un control, con su auditoría', async () => {
    const animalId = await s.nuevoAnimal();
    const creado = await cuenta.propietario.post(RUTA, control(animalId));
    const id = creado.cuerpo.control.id as string;

    const lista = await cuenta.propietario.get(`${RUTA}?hembraId=${animalId}`);
    const corregido = await cuenta.propietario.put(`${RUTA}/${id}`, {
      fecha: '2026-10-10',
      litros: '16',
      destino: 'terneros',
    });
    const igual = await cuenta.propietario.put(`${RUTA}/${id}`, {
      fecha: '2026-10-10',
      litros: '16',
      destino: 'terneros',
    });
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.control).toMatchObject({
      hembraId: animalId,
      litros: '14.50',
      destino: 'venta',
      retiroForzado: false,
    });
    expect(lista.cuerpo).toHaveLength(1);
    expect(corregido.cuerpo).toMatchObject({ litros: '16.00', destino: 'terneros' });
    expect(igual.cuerpo.error.codigo).toBe('cambio_sin_efecto');
    expect(eliminado.estado).toBe(204);
    expect(await auditadas('ganaderia.leche', 'corregir', id)).toHaveLength(1);
    expect(await auditadas('ganaderia.leche', 'eliminar', id)).toHaveLength(1);
  });

  it('una hembra no tiene dos controles el mismo día y un macho no lleva control', async () => {
    const animalId = await s.nuevoAnimal();
    await cuenta.propietario.post(RUTA, control(animalId));
    const toro = await s.nuevoAnimal({ sexo: 'macho', categoria: 'toro', proposito: 'reproductor' });

    const repetido = await cuenta.propietario.post(RUTA, control(animalId));
    const macho = await cuenta.propietario.post(RUTA, control(toro));

    expect(repetido.estado).toBe(409);
    expect(repetido.cuerpo.error.codigo).toBe('control_lechero_ya_registrado');
    expect(macho.cuerpo.error.codigo).toBe('evento_solo_para_hembras');
  });

  it('con la misma clave de captura repetir devuelve el control ya creado, con 200', async () => {
    const animalId = await s.nuevoAnimal();
    const datos = control(animalId, { claveDeCaptura: randomUUID() });

    const primero = await cuenta.propietario.post(RUTA, datos);
    const segundo = await cuenta.propietario.post(RUTA, datos);
    const otro = await cuenta.propietario.post(RUTA, { ...datos, litros: '20' });

    expect(primero.estado).toBe(201);
    expect(segundo.estado).toBe(200);
    expect(segundo.cuerpo).toMatchObject({ repetido: true, control: { id: primero.cuerpo.control.id } });
    expect(otro.cuerpo.error.codigo).toBe('clave_de_captura_reutilizada');
  });

  it('la solicitud nunca puede traer retiroForzado: el servidor lo marca', async () => {
    const animalId = await s.nuevoAnimal();

    const respuesta = await cuenta.propietario.post(RUTA, control(animalId, { retiroForzado: true }));

    expect(respuesta.estado).toBe(400);
  });
});

describe('la leche de una hembra en retiro', () => {
  it('no se vende, se descarta o se da a terneros sin forzar, y pasado el retiro se vende', async () => {
    const animalId = await vacaEnRetiro();

    const venta = await cuenta.propietario.post(RUTA, control(animalId, { fecha: '2026-10-02' }));
    const descarte = await cuenta.propietario.post(
      RUTA,
      control(animalId, { fecha: '2026-10-02', destino: 'descarte' }),
    );
    const despues = await cuenta.propietario.post(RUTA, control(animalId, { fecha: '2026-10-05' }));

    expect(venta.cuerpo.error.codigo).toBe('leche_en_retiro');
    expect(descarte.estado).toBe(201);
    expect(despues.cuerpo.control.retiroForzado).toBe(false);
  });

  it('con el permiso y un motivo se fuerza: queda marcado y en la auditoría permanente `autorizar`', async () => {
    const animalId = await vacaEnRetiro();
    const motivo = 'La planta lo exigió, análisis limpio';

    const corto = await cuenta.propietario.post(
      RUTA,
      control(animalId, { fecha: '2026-10-02', forzarRetiro: { motivo: 'corto' } }),
    );
    const forzado = await cuenta.propietario.post(
      RUTA,
      control(animalId, { fecha: '2026-10-02', forzarRetiro: { motivo } }),
    );
    const id = forzado.cuerpo.control.id as string;
    const entradas = await comoPropietario<{ motivo: string; anterior: { retiroHasta: string; animalId: string } }>(
      `select motivo, anterior from core.auditoria where recurso = 'ganaderia.retiros' and accion = 'autorizar' and registro_id = $1`,
      [id],
    );

    expect(corto.estado).toBe(400);
    expect(forzado.estado).toBe(201);
    expect(forzado.cuerpo.control.retiroForzado).toBe(true);
    expect(entradas).toHaveLength(1);
    expect(entradas[0]).toMatchObject({ motivo, anterior: { retiroHasta: '2026-10-04', animalId } });
  });

  it('quien no tiene el permiso de forzar recibe 403 aunque dé un motivo', async () => {
    const encargado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Forzar',
      permisos: [
        'ganaderia.leche.ver',
        'ganaderia.leche.crear',
        'ganaderia.animales.ver',
        'empresas.localidades.ver',
        'empresas.localidades.crear',
        'empresas.tipos-de-localidad.ver',
      ],
    });
    const suya = await crearLocalidadDePrueba(encargado, 'CTL-2');
    const animalId = await s.nuevoAnimal({ localidadId: suya });
    await s.aplicar(animalId);
    const motivo = 'Motivo largo y claro';

    const respuesta = await encargado.post(RUTA, control(animalId, { fecha: '2026-10-02', forzarRetiro: { motivo } }));

    expect(respuesta.estado).toBe(403);
    expect(
      await comoPropietario('select 1 from ganaderia.controles_lecheros where hembra_id = $1', [animalId]),
    ).toHaveLength(0);
  });
});

describe('series y jornadas', () => {
  it('la serie guarda todos o ninguno, y reenviarla no duplica', async () => {
    const [a, b] = [await s.nuevoAnimal(), await s.nuevoAnimal()];
    const toro = await s.nuevoAnimal({ sexo: 'macho', categoria: 'toro', proposito: 'reproductor' });
    const fila = (hembraId: string, claveDeCaptura?: string) => ({ ...control(hembraId), claveDeCaptura });
    const buenas = [fila(a, randomUUID()), fila(b, randomUUID())];

    const mala = await cuenta.propietario.post(`${RUTA}/serie`, { controles: [buenas[0], fila(toro)] });
    const primera = await cuenta.propietario.post(`${RUTA}/serie`, { controles: buenas });
    const reenvio = await cuenta.propietario.post(`${RUTA}/serie`, { controles: buenas });
    const lista = await cuenta.propietario.get(`${RUTA}?desde=2026-10-10&hasta=2026-10-10`);

    expect(mala.cuerpo.error.mensaje).toContain('Control 2 de la serie');
    expect(primera.estado).toBe(201);
    expect(reenvio.cuerpo.controles.every((c: { repetido: boolean }) => c.repetido)).toBe(true);
    const deLasDos = lista.cuerpo.filter((c: { hembraId: string }) => [a, b].includes(c.hembraId));
    expect(deLasDos).toHaveLength(2);
  });

  it('eliminar la jornada lleva sus controles con su auditoría', async () => {
    const animalId = await s.nuevoAnimal();
    const jornadaId = await s.abrirJornada();
    const creado = await cuenta.propietario.post(RUTA, control(animalId, { fecha: '2026-10-01', jornadaId }));
    const id = creado.cuerpo.control.id as string;

    const eliminada = await cuenta.propietario.delete(`/api/ganaderia/jornadas/${jornadaId}`);

    expect(creado.estado).toBe(201);
    expect(eliminada.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect(await auditadas('ganaderia.leche', 'eliminar', id)).toHaveLength(1);
  });
});

describe('lo que une el control con otros recursos', () => {
  it('una hembra con controles ya no se elimina', async () => {
    const animalId = await s.nuevoAnimal();
    await cuenta.propietario.post(RUTA, control(animalId));

    const eliminar = await cuenta.propietario.delete(`/api/ganaderia/animales/${animalId}`);

    expect(eliminar.cuerpo.error.codigo).toBe('animal_con_historia');
  });

  it('el balance contrasta lo medido por hembra contra el tanque del día', async () => {
    const animalId = await s.nuevoAnimal({ fechaDeAlta: '2026-05-01' });
    const medido = await cuenta.propietario.post(RUTA, control(animalId, { fecha: '2026-06-10', litros: '20' }));
    expect(medido.estado).toBe(201);
    const ordeno = {
      localidadId: s.localidadId,
      fecha: '2026-06-10',
      turno: 'unico',
      litrosTotales: '60',
      litrosEntregados: '60',
      entregas: [{ comprador: 'Planta', litros: '60' }],
    };
    await cuenta.propietario.post('/api/ganaderia/ordenos', ordeno);

    const balance = await cuenta.propietario.get(
      `/api/ganaderia/leche/balance?desde=2026-06-01&hasta=2026-06-30&localidadId=${s.localidadId}`,
    );

    expect(balance.cuerpo.controlContraTanque).toMatchObject([
      { fecha: '2026-06-10', litrosControlados: '20.00', litrosDelTanque: '60.00', diferencia: '40.00' },
    ]);
  });

  it('los controles solo se corrigen o eliminan con su permiso y dentro de la finca que se ve', async () => {
    const animalId = await s.nuevoAnimal();
    const id = (await cuenta.propietario.post(RUTA, control(animalId))).cuerpo.control.id as string;
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lector',
      apellidos: 'Controles',
      permisos: ['ganaderia.leche.ver'],
    });

    expect((await lector.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await lector.delete(`${RUTA}/${id}`)).estado).toBe(403);
  });
});
