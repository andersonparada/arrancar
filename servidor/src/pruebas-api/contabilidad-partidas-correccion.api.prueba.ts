import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  RUTA_DE_PARTIDAS as RUTA,
  cuerpoDePartida,
  empresaConCuentas,
  type EmpresaConCuentas,
} from './soporte/escenario-de-partidas-api.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
let e: EmpresaConCuentas;

beforeAll(async () => {
  e = await empresaConCuentas(entorno, 'propietariocorreccion');
});

const duenio = () => e.cuenta.propietario;

async function contabilizada(cambios: Record<string, unknown> = {}) {
  const creada = await duenio().post(RUTA, cuerpoDePartida(e, cambios));
  expect(creada.estado).toBe(201);
  const hecha = await duenio().post(`${RUTA}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado).toBe(200);
  return hecha.cuerpo as { id: string; numero: number };
}

const auditoriaDe = (registroId: string) =>
  comoPropietario<{ accion: string; motivo: string | null; anterior: { estado: string } }>(
    `select accion, motivo, anterior from core.auditoria where recurso = 'contabilidad.partidas' and registro_id = $1 order by creado_en`,
    [registroId],
  );

describe('anular y reversar por API', () => {
  it('anular conserva el número y deja la partida en la auditoría permanente', async () => {
    const { id, numero } = await contabilizada();

    const anulada = await duenio().post(`${RUTA}/${id}/anular`, { motivo: 'Se registró dos veces' });

    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', numero, motivoDeAnulacion: 'Se registró dos veces' });
    expect(await auditoriaDe(id)).toMatchObject([
      { accion: 'anular', motivo: 'Se registró dos veces', anterior: { estado: 'contabilizada' } },
    ]);
    expect((await duenio().post(`${RUTA}/${id}/anular`, { motivo: 'Otra vez' })).cuerpo.error.codigo).toBe(
      'estado_de_partida_invalido',
    );
  });

  it('reversar crea otra partida con las líneas invertidas y la original sigue contabilizada', async () => {
    const original = await contabilizada();

    const reversa = await duenio().post(`${RUTA}/${original.id}/reversar`, {
      motivo: 'Monto equivocado',
      fecha: '2026-02-12',
    });
    const repetida = await duenio().post(`${RUTA}/${original.id}/reversar`, { motivo: 'Otra' });

    expect(reversa.estado).toBe(200);
    expect(reversa.cuerpo).toMatchObject({
      estado: 'contabilizada',
      tipo: 'correccion',
      fecha: '2026-02-12',
      glosa: `Reversa de la partida ${original.numero}: Monto equivocado`,
      reversaDeId: original.id,
    });
    expect(reversa.cuerpo.lineas.map((l: { debe: string }) => l.debe)).toEqual(['100.00', '0.00']); // lo invertido se muestra con el Debe primero (4O7)
    expect((await duenio().get(`${RUTA}/${original.id}`)).cuerpo).toMatchObject({
      estado: 'contabilizada',
      reversadaPorId: reversa.cuerpo.id,
    });
    expect(repetida.cuerpo.error.codigo).toBe('partida_ya_reversada');
    expect((await auditoriaDe(original.id)).map(({ accion }) => accion)).toEqual(['anular']);
  });
});

describe('respaldo de la partida', () => {
  it('se adjunta al borrador, se abre desde la partida y se reemplaza dejando rastro', async () => {
    const creada = await duenio().post(RUTA, cuerpoDePartida(e));
    const ruta = `${RUTA}/${creada.cuerpo.id}/respaldo`;
    const imagen = await crearImagenPng();

    const subida = await duenio().subirImagen('POST', ruta, imagen);
    const abierto = await duenio().get(ruta);
    const reemplazo = await duenio().subirImagen('POST', ruta, imagen);

    expect(subida.cuerpo.tieneArchivoDeRespaldo).toBe(true);
    expect(abierto.estado).toBe(200);
    expect(String(abierto.cabeceras['content-type'])).toMatch(/^image\//);
    expect(reemplazo.estado).toBe(200);
    expect((await auditoriaDe(creada.cuerpo.id)).map(({ accion }) => accion)).toEqual(['adjuntar']);
  });

  it('una partida contabilizada ya no recibe respaldo y sin archivo no hay qué abrir', async () => {
    const { id } = await contabilizada();

    const subida = await duenio().subirImagen('POST', `${RUTA}/${id}/respaldo`, await crearImagenPng());

    expect(subida.cuerpo.error.codigo).toBe('estado_de_partida_invalido');
    expect((await duenio().get(`${RUTA}/${id}/respaldo`)).estado).toBe(404);
  });
});

describe('aprobación', () => {
  it('con la variable de la empresa, la partida pasa por aprobar y la aprueba otra persona', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const sinMotivo = await entorno.soporte.put('/api/configuracion/contabilidad.partidas.requieren_aprobacion', {
      nivel: 'empresa',
      valor: true,
    });
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_configuracion_requerido');
    const cambio = await entorno.soporte.put('/api/configuracion/contabilidad.partidas.requieren_aprobacion', {
      nivel: 'empresa',
      valor: true,
      motivo: 'La empresa pide revisar las partidas',
    });
    expect(cambio.estado).toBe(204);
    const rol = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Contable', permisos });
    const autor = await rol('Autor', [
      'contabilidad.partidas.ver',
      'contabilidad.partidas.crear',
      'contabilidad.partidas.aprobar',
    ]);
    const jefe = await rol('Jefe', ['contabilidad.partidas.ver', 'contabilidad.partidas.aprobar']);
    const creada = await autor.post(RUTA, cuerpoDePartida(e));

    const directa = await duenio().post(`${RUTA}/${creada.cuerpo.id}/contabilizar`, {});
    const enviada = await autor.post(`${RUTA}/${creada.cuerpo.id}/enviar`, {});
    const propia = await autor.post(`${RUTA}/${creada.cuerpo.id}/aprobar`, {});
    const aprobada = await jefe.post(`${RUTA}/${creada.cuerpo.id}/aprobar`, {});

    expect(directa.cuerpo.error.codigo).toBe('aprobacion_requerida');
    expect(enviada.cuerpo.estado).toBe('por_aprobar');
    expect(propia.cuerpo.error.codigo).toBe('aprobar_la_propia');
    expect(aprobada.cuerpo).toMatchObject({ estado: 'contabilizada' });
    await entorno.soporte.delete(
      '/api/configuracion/contabilidad.partidas.requieren_aprobacion?nivel=empresa&motivo=Restablecer',
    );
  });
});

describe('reversa con fecha anterior a la original', () => {
  it('se rechaza con fecha_anterior_a_la_original', async () => {
    const original = await contabilizada({ fecha: '2026-02-20' });

    const reversa = await duenio().post(`${RUTA}/${original.id}/reversar`, { motivo: 'Error', fecha: '2026-02-01' });

    expect(reversa.estado).toBe(400);
    expect(reversa.cuerpo.error.codigo).toBe('fecha_anterior_a_la_original');
  });
});

// Va al final: cerrar febrero y abril deja esos meses sin escritura para el resto del archivo.
describe('períodos cerrados por API', () => {
  it('con el mes cerrado no se escribe ni se anula: se reversa en un período abierto', async () => {
    const original = await contabilizada({ fecha: '2026-04-10' });
    const borrador = await duenio().post(RUTA, cuerpoDePartida(e, { fecha: '2026-04-11' }));
    for (const mes of [2, 4]) {
      await comoPropietario(
        "update contabilidad.periodos set estado = 'cerrado', cerrado_en = now() where empresa_id = $1 and ejercicio = 2026 and mes = $2",
        [e.cuenta.empresaId, mes],
      );
    }

    const nueva = await duenio().post(RUTA, cuerpoDePartida(e, { fecha: '2026-04-12' }));
    const contabilizar = await duenio().post(`${RUTA}/${borrador.cuerpo.id}/contabilizar`, {});
    const anular = await duenio().post(`${RUTA}/${original.id}/anular`, { motivo: 'Error' });
    const reversa = await duenio().post(`${RUTA}/${original.id}/reversar`, { motivo: 'Error', fecha: '2026-05-02' });

    for (const respuesta of [nueva, contabilizar, anular]) {
      expect(respuesta.cuerpo.error.codigo).toBe('periodo_contable_cerrado');
    }
    expect(reversa.cuerpo).toMatchObject({ estado: 'contabilizada', mes: 5 });
  });

  it('anular o reversar lo que mueve una cuenta de control pide el permiso de cuentas de control', async () => {
    const control = await duenio().post('/api/contabilidad/cuentas', {
      codigo: '1.3',
      nombre: 'Proveedores',
      esDeDetalle: true,
      esDeControl: true,
      rubro: 'cuentas_por_cobrar',
      claseDeFlujo: 'operacion',
      naturaleza: 'deudora',
      tipo: 'balance',
    });
    expect(control.estado).toBe(201);
    const lineas = [
      { cuentaId: control.cuerpo.id, debe: '5.00', haber: '0' },
      { cuentaId: e.caja, debe: '0', haber: '5.00' },
    ];
    const original = await contabilizada({ lineas, fecha: '2026-06-10' });
    const corrector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Corrector',
      apellidos: 'Partidas',
      permisos: ['contabilidad.partidas.ver', 'contabilidad.partidas.anular', 'contabilidad.partidas.reversar'],
    });

    for (const accion of ['anular', 'reversar']) {
      const respuesta = await corrector.post(`${RUTA}/${original.id}/${accion}`, { motivo: 'Error' });
      expect(respuesta.cuerpo.error.codigo).toBe('cuenta_de_control_sin_permiso');
    }
    const reversa = await duenio().post(`${RUTA}/${original.id}/reversar`, { motivo: 'Error' });
    expect(reversa.cuerpo).toMatchObject({ estado: 'contabilizada', esConciliatoria: true });
  });
});
