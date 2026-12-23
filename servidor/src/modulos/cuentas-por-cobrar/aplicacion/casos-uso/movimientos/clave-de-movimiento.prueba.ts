import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import { hashDelContenidoDelMovimiento } from '../../apoyo/movimientos/hash-de-operaciones-de-caja.js';

const solicitud: SolicitudDeMovimiento = {
  turnoId: randomUUID(),
  tipo: 'ingreso',
  medioId: randomUUID(),
  monto: '50.00',
  conceptoId: randomUUID(),
  descripcion: null,
  referencia: null,
  fotoArchivoId: null,
  autorizacionId: null,
  claveDeIdempotencia: randomUUID(),
  compra: null,
};

describe('huella del contenido de un movimiento', () => {
  it('no cambia con la clave ni con la autorización, y sí con lo que se registra', () => {
    const huella = hashDelContenidoDelMovimiento(solicitud);

    expect(hashDelContenidoDelMovimiento({ ...solicitud, autorizacionId: randomUUID() })).toBe(huella);
    expect(hashDelContenidoDelMovimiento({ ...solicitud, monto: '51.00' })).not.toBe(huella);
    expect(hashDelContenidoDelMovimiento({ ...solicitud, descripcion: 'Otro' })).not.toBe(huella);
  });
});
