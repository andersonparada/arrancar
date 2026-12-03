import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearImagenPng } from './soporte/imagenes.js';
import { MOVIMIENTOS, armarEscenarioDeCaja, cajaConTurno, type EscenarioDeCaja } from './soporte/escenario-de-caja.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCaja;
let turnoId: string;

const subirComprobante = async () =>
  e.ana.subirImagen('POST', `${MOVIMIENTOS}/comprobantes`, await crearImagenPng(80, 60));

const registrarConComprobante = (fotoArchivoId: string) =>
  e.ana.post(MOVIMIENTOS, {
    turnoId,
    tipo: 'ingreso',
    medioId: e.efectivo,
    monto: '10.00',
    conceptoId: e.conceptoDeIngreso,
    claveDeIdempotencia: randomUUID(),
    fotoArchivoId,
  });

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Comprobantes de caja', 'propietariocomprobantes');
  ({ turnoId } = await cajaConTurno(e.ana, 'Caja de comprobantes'));
});

describe('comprobante de un movimiento (R-17)', () => {
  it('se sube con dueño, se liga a un movimiento y se abre solo por la ruta del movimiento', async () => {
    const subido = await subirComprobante();
    expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(201);

    const registrado = await registrarConComprobante(subido.cuerpo.archivoId);

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const abierto = await e.ana.get(`${MOVIMIENTOS}/${registrado.cuerpo.id}/comprobante`);
    expect(abierto.estado).toBe(200);
    expect(abierto.cabeceras['cache-control']).toBe('private, no-store');
    expect((await e.ana.get(`/api/archivos/${subido.cuerpo.archivoId}`)).estado).toBe(404);
  });

  it('el mismo comprobante no sirve para un segundo movimiento', async () => {
    const subido = await subirComprobante();
    await registrarConComprobante(subido.cuerpo.archivoId);

    const repetido = await registrarConComprobante(subido.cuerpo.archivoId);

    expect(repetido.cuerpo.error.codigo).toBe('comprobante_no_valido');
  });

  it('una imagen subida por la ruta general de archivos no es un comprobante', async () => {
    const suelta = await e.ana.subirImagen('POST', '/api/archivos', await crearImagenPng(80, 60));

    const respuesta = await registrarConComprobante(suelta.cuerpo.id);

    expect(respuesta.cuerpo.error.codigo).toBe('comprobante_no_valido');
  });
});
