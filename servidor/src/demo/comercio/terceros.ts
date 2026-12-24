/** Los proveedores y clientes del comercio, cada uno con su régimen puesto para que no se proponga retención. */
import type { ClienteDeDemo } from '../cliente.js';
import { nitDeDemo, personaDeDemo, telefonoDeDemo } from '../identidades.js';
import { crear, type Proveedor, type Terceros } from './tienda.js';

const DIRECCION = 'Chiquimula, Chiquimula';

const FISCAL_DE_PROVEEDOR = {
  'libro-de-compras': { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
};
const FISCAL_DE_CLIENTE = { 'libro-de-ventas': { agenteDeRetencionIva: 'ninguno', retieneIsr: false } };

const empresa = (razonSocial: string) => ({ tipo: 'juridica', razonSocial: `${razonSocial} (ejemplo)` });

async function proveedor(dueno: ClienteDeDemo, n: number, nombre: object): Promise<Proveedor> {
  const nit = nitDeDemo(n);
  const tercero = await crear(dueno, '/api/terceros', {
    ...nombre,
    nit,
    direccion: DIRECCION,
    telefono: telefonoDeDemo(n),
    papel: { tipo: 'proveedor' },
    secciones: FISCAL_DE_PROVEEDOR,
  });
  const ficha = await dueno.get<{ proveedor: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: ficha.proveedor.id, nit };
}

async function cliente(dueno: ClienteDeDemo, n: number, nombre: string): Promise<string> {
  const tercero = await crear(dueno, '/api/terceros', {
    ...empresa(nombre),
    nit: nitDeDemo(n),
    direccion: DIRECCION,
    telefono: telefonoDeDemo(n),
    papel: { tipo: 'cliente', clase: 'directo' },
    secciones: FISCAL_DE_CLIENTE,
  });
  return (await dueno.get<{ cliente: { id: string } }>(`/api/terceros/${tercero}`)).cliente.id;
}

export async function crearTerceros(dueno: ClienteDeDemo): Promise<Terceros> {
  return {
    proveedores: {
      mercaderia: await proveedor(dueno, 11, empresa('Distribuidora Tamarindo')),
      arrendante: await proveedor(dueno, 12, { tipo: 'individual', ...personaDeDemo(20) }),
      electrica: await proveedor(dueno, 13, empresa('Energía Quebrada')),
    },
    alCredito: [await cliente(dueno, 14, 'Constructora Cedral'), await cliente(dueno, 15, 'Herrería Platanar')],
    deServicio: [
      await cliente(dueno, 16, 'Hotel Llovizna'),
      await cliente(dueno, 17, 'Colegio Vereda'),
      await cliente(dueno, 18, 'Panadería Cafetal'),
    ],
  };
}
