/** Armar y volver a armar la apertura de una empresa de hechos de Inventarios (CT-ORI-h y r). */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle } from './contabilidad-de-modulos.js';
import type { EscenarioDeHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { cerrarLaCarga } from './escenario-de-puente-de-inventarios.js';

export const exigir = (respuesta: { estado: number; cuerpo: any }): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
};

/** Enlaza la puente de apertura y arma, si iniciar la contabilidad no pudo armar solo. */
export async function armarLaApertura({ e, propietario }: EscenarioDeHechosDeInventarios): Promise<void> {
  const cuentaId = await crearCuentaDeDetalle(propietario, { codigo: '1.8', nombre: 'Puente de apertura' });
  exigir(await propietario.put('/api/contabilidad/enlaces/puente_de_apertura', { llave: null, cuentaId }));
  const [inicio] = await comoPropietario<{ armada: boolean }>(
    'select iniciada_en is not null as armada from contabilidad.inicios where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  if (!inicio!.armada) exigir(await propietario.post('/api/contabilidad/inicio/aperturas', {}));
}

export async function armarOtraVez({ e, propietario }: EscenarioDeHechosDeInventarios): Promise<void> {
  const carga = `/api/empresas/${e.cuenta.empresaId}/carga-inicial`;
  exigir(await propietario.post(`${carga}/reabrir`, { motivo: 'Corregir' }));
  await cerrarLaCarga(e);
  exigir(await propietario.post('/api/contabilidad/hechos/reprocesar', {}));
}
