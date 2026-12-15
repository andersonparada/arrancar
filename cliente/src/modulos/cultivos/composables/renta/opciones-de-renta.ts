import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { mesesDelContrato, nombreDelMes } from './meses-de-renta';

/** Los artículos activos por nombre; pide elegir uno. */
export const opcionesDeArticulos = (articulos: ArticuloParaProducto[]): OpcionDeRegistro[] => [
  { valor: null, texto: 'Elija el artículo' },
  ...articulos
    .filter(({ activo }) => activo)
    .map(({ id, nombre, unidadBaseNombre }) => ({
      valor: id,
      texto: unidadBaseNombre ? `${nombre} (${unidadBaseNombre})` : nombre,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

/**
 * Los ciclos abiertos de la localidad del contrato que ocupan alguna de sus parcelas, por nombre. Es solo para no
 * ofrecer lo que no sirve: el servidor valida igual.
 */
export function opcionesDeCiclosDelContrato(
  ciclos: CicloParaLabor[],
  contrato: ContratoParaRenta | null,
): OpcionDeRegistro[] {
  const parcelas = new Set(contrato?.parcelas.map((p) => p.parcelaId));
  return [
    { valor: null, texto: 'Elija el ciclo' },
    ...ciclos
      .filter((c) => c.localidadId === contrato?.localidadId && c.parcelas.some((p) => parcelas.has(p.parcelaId)))
      .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}` }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
  ];
}

/** Los meses que el contrato puede devengar, del más reciente al más antiguo. */
export const opcionesDeMeses = (contrato: ContratoParaRenta | null, hoy: string): OpcionDeRegistro[] =>
  contrato ? mesesDelContrato(contrato, hoy).map((mes) => ({ valor: mes, texto: nombreDelMes(mes) })) : [];

/** A dónde se carga la renta: a un ciclo o a la bolsa común de la localidad del contrato. */
export const OPCIONES_DE_DESTINO_DE_RENTA: Array<{ valor: 'ciclo' | 'bolsa'; texto: string }> = [
  { valor: 'ciclo', texto: 'A un ciclo' },
  { valor: 'bolsa', texto: 'Costo común de la localidad del contrato (bolsa)' },
];

/** La fecha de hoy del dispositivo como `AAAA-MM-DD`. */
export function hoyLocal(): string {
  const ahora = new Date();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  return `${ahora.getFullYear()}-${mes}-${String(ahora.getDate()).padStart(2, '0')}`;
}
