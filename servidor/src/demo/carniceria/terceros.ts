/** Quien vende las canales y las bolsas, y el comedor que compra fiado. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { nitDeDemo, telefonoDeDemo } from '../identidades.js';
import type { CatalogosDeLaCarniceria } from './quien.js';

const DIRECCION = 'Chiquimula, Chiquimula';
/** Régimen general y sin retención: la carnicería no es agente. */
const FISCAL_DE_PROVEEDOR = {
  'libro-de-compras': { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
};
const FISCAL_DE_CLIENTE = { 'libro-de-ventas': { agenteDeRetencionIva: 'ninguno', retieneIsr: false } };

const ficha = (n: number, razonSocial: string) => ({
  tipo: 'juridica',
  razonSocial: `${razonSocial} (ejemplo)`,
  nit: nitDeDemo(n),
  direccion: DIRECCION,
  telefono: telefonoDeDemo(n),
});

async function proveedor(dueno: ClienteDeDemo, n: number, nombre: string) {
  const datos = { ...ficha(n, nombre), papel: { tipo: 'proveedor' }, secciones: FISCAL_DE_PROVEEDOR };
  const tercero = await crear(dueno, '/api/terceros', datos);
  const creado = await dueno.get<{ proveedor: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: creado.proveedor.id, nit: datos.nit };
}

async function cliente(dueno: ClienteDeDemo, n: number, nombre: string): Promise<string> {
  const datos = { ...ficha(n, nombre), papel: { tipo: 'cliente', clase: 'directo' }, secciones: FISCAL_DE_CLIENTE };
  const tercero = await crear(dueno, '/api/terceros', datos);
  return (await dueno.get<{ cliente: { id: string } }>(`/api/terceros/${tercero}`)).cliente.id;
}

export async function crearTercerosDeLaCarniceria(
  dueno: ClienteDeDemo,
): Promise<Pick<CatalogosDeLaCarniceria, 'proveedores' | 'comedorId'>> {
  return {
    proveedores: {
      canales: await proveedor(dueno, 71, 'Destace Barranco'),
      insumos: await proveedor(dueno, 72, 'Empaques Cafetal'),
    },
    comedorId: await cliente(dueno, 73, 'Fonda Madrugada'),
  };
}
