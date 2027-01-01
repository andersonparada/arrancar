/** Lo que comparten las cargas de las tres empresas. */
import { deCentavos } from '../modulos/core/compartido/dominio/centavos.js';
import type { ClienteDeDemo } from './cliente.js';

export interface Creado {
  id: string;
}

/** Centavos como el texto que recibe la API. */
export const q = deCentavos;

/** Crea y devuelve el identificador. */
export async function crear(cliente: ClienteDeDemo, ruta: string, cuerpo: object): Promise<string> {
  return (await cliente.post<Creado>(ruta, cuerpo)).id;
}

/** Algo que pasó un día. Los hechos se cargan en orden de fecha y, del mismo día, en el orden en que se declaran. */
export interface Hecho<Contexto> {
  fecha: string;
  hacer: (contexto: Contexto) => Promise<unknown>;
}

export const enOrdenDeFecha = <Contexto>(hechos: Hecho<Contexto>[]): Hecho<Contexto>[] =>
  [...hechos].sort((a, b) => a.fecha.localeCompare(b.fecha));

/** Para quien entra a varias empresas: deja activa la que lleva ese nombre. */
export async function entrarEn(cliente: ClienteDeDemo, empresa: string): Promise<void> {
  const empresas = await cliente.get<{ id: string; nombre: string }[]>('/api/empresas');
  const empresaId = empresas.find(({ nombre }) => nombre === empresa)!.id;
  await cliente.put('/api/sesion/empresa-activa', { empresaId });
}
