import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

export const CONEXIONES = '/api/facturacion-fel/conexiones';

export interface FincaDePractica extends CuentaDePrueba {
  usuarioId: string;
  conexionId: string;
  nit: string;
}

interface Pedido {
  usuario: string;
  nit: string;
  uso?: 'operacion' | 'pruebas';
}

/** Una empresa de práctica con su conexión al simulador ya activa. */
export async function fincaDePractica(entorno: EntornoApi, { usuario, nit, uso }: Pedido): Promise<FincaDePractica> {
  const cuenta = await darDeAltaCuenta(entorno, { nombre: usuario, usuario, modulos: ['facturacion-fel'] });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
  await entorno.soporte.put('/api/facturacion-fel/emisor/practica', { esDePractica: true });
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}`, { nombre: `Finca ${usuario}`, nit });
  const datos = { nombre: 'Simulada', certificador: 'simulador', uso: uso ?? 'operacion' };
  const creada = await cuenta.propietario.post(CONEXIONES, datos);
  expect(creada.estado).toBe(201);
  const conexionId: string = creada.cuerpo.id;
  await cuenta.propietario.post(`${CONEXIONES}/${conexionId}/probar`, {});
  expect((await cuenta.propietario.post(`${CONEXIONES}/${conexionId}/activar`, {})).estado).toBe(204);
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [usuario]);
  return { ...cuenta, usuarioId: fila!.id, conexionId, nit: nit.replace('-', '') };
}

/** La sentencia que crea una solicitud a mano, con un documento dueño inventado. */
export function solicitudAMano(finca: FincaDePractica, cambios: Record<string, unknown> = {}) {
  const fila = {
    id: randomUUID(),
    empresa_id: finca.empresaId,
    cuenta_id: finca.cuentaId,
    conexion_id: finca.conexionId,
    operacion: 'emitir',
    clase: 'documento',
    recurso_dueno: 'dueno-de-prueba.ventas',
    documento_dueno_id: randomUUID(),
    tipo_dte: 'FACT',
    version_del_catalogo: '1',
    huella_del_documento: 'x',
    emitido_en: '2027-01-04T10:15:00-06:00',
    solicitada_por: finca.usuarioId,
    ...cambios,
  };
  const columnas = Object.keys(fila);
  const marcas = columnas.map((_, i) => `$${i + 1}`).join(', ');
  return {
    id: fila.id,
    sql: `insert into facturacion_fel.solicitudes (${columnas.join(', ')}) values (${marcas})`,
    parametros: Object.values(fila),
  };
}
