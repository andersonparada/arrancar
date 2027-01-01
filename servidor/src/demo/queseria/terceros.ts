/** Quien vende la leche y los insumos, y los dos clientes que compran fiado. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { nitDeDemo, telefonoDeDemo } from '../identidades.js';
import type { CatalogosDeLaQueseria } from './quien.js';

const DIRECCION = 'Chiquimula, Chiquimula';
const FISCAL_DE_PROVEEDOR = {
  'libro-de-compras': { regimenIva: 'pequeno_contribuyente', regimenIsr: null, esAgenteDeRetencionIva: false },
};
const FISCAL_DE_CLIENTE = { 'libro-de-ventas': { agenteDeRetencionIva: 'ninguno', retieneIsr: false } };

const ficha = (n: number, razonSocial: string) => ({
  tipo: 'juridica',
  razonSocial: `${razonSocial} (ejemplo)`,
  nit: nitDeDemo(n),
  direccion: DIRECCION,
  telefono: telefonoDeDemo(n),
});

async function proveedor(duena: ClienteDeDemo, n: number, nombre: string) {
  const datos = { ...ficha(n, nombre), papel: { tipo: 'proveedor' }, secciones: FISCAL_DE_PROVEEDOR };
  const tercero = await crear(duena, '/api/terceros', datos);
  const creado = await duena.get<{ proveedor: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: creado.proveedor.id, nit: datos.nit };
}

async function cliente(duena: ClienteDeDemo, n: number, nombre: string): Promise<string> {
  const datos = { ...ficha(n, nombre), papel: { tipo: 'cliente', clase: 'directo' }, secciones: FISCAL_DE_CLIENTE };
  const tercero = await crear(duena, '/api/terceros', datos);
  return (await duena.get<{ cliente: { id: string } }>(`/api/terceros/${tercero}`)).cliente.id;
}

export async function crearTercerosDeLaQueseria(
  duena: ClienteDeDemo,
): Promise<Pick<CatalogosDeLaQueseria, 'proveedores' | 'clientes'>> {
  return {
    proveedores: {
      leche: await proveedor(duena, 61, 'Lechería Cedral'),
      insumos: await proveedor(duena, 62, 'Agroservicio Vereda'),
    },
    clientes: [await cliente(duena, 63, 'Tienda Platanar'), await cliente(duena, 64, 'Comedor Guayabal')],
  };
}
