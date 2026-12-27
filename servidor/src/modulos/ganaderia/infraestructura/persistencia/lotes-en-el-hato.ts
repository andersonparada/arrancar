import type { ExistenciaDeLote, MovimientoDeCabezasDeLote } from '../../aplicacion/puertos/cabezas-de-lotes.js';
import type { MovimientoDeCabezas, TipoDeMovimiento } from '../../dominio/cabezas-del-hato.js';
import type { Propiedad, Proposito } from '../../dominio/datos-del-animal.js';
import type { FilaDeCabezas } from '../../dominio/diferencias-de-conteo.js';
import type { Especie } from '../../dominio/especies.js';
import type { CorteDeExistencias } from '../../dominio/existencias-del-hato.js';

/** Cómo entran en los reportes del hato las cabezas de los lotes. */

/** El propósito del reporte sale de la finalidad del lote; lo que no tiene equivalente se muestra como cría. */
const PROPOSITO_DE_LA_FINALIDAD: Readonly<Record<string, Proposito>> = {
  engorde: 'engorde',
  ordeno: 'leche',
  descarte: 'descarte',
};

/** Las entradas a mano son «otras altas»; pasar cabezas es una reclasificación y el descarte, una muerte. */
const TIPO_EN_EL_HATO: Readonly<Record<string, TipoDeMovimiento>> = {
  alta_inicial: 'otra_alta',
  recibido_de_tercero: 'otra_alta',
  paso_entrada: 'reclasificacion_entra',
  paso_salida: 'reclasificacion_sale',
  traslado_entrada: 'traslado_entra',
  traslado_salida: 'traslado_sale',
  descarte: 'muerte',
};

export const filaDeLote = (fila: ExistenciaDeLote): FilaDeCabezas => ({
  especie: fila.especie as Especie,
  categoria: fila.categoria,
  propiedad: fila.propiedad as Propiedad,
  parcelaId: null,
  loteId: fila.loteId,
  cabezas: fila.cabezas,
});

export const corteDeLote = (fila: ExistenciaDeLote): CorteDeExistencias => ({
  localidadId: fila.localidadId,
  especie: fila.especie as Especie,
  categoria: fila.categoria,
  proposito: PROPOSITO_DE_LA_FINALIDAD[fila.finalidad] ?? 'cria',
  propiedad: fila.propiedad as Propiedad,
  porcentajePropio: fila.porcentajePropio,
  cabezas: fila.cabezas,
});

export const movimientoDeLote = (fila: MovimientoDeCabezasDeLote): MovimientoDeCabezas => ({
  ...fila,
  tipo: TIPO_EN_EL_HATO[fila.tipo] ?? (fila.tipo as TipoDeMovimiento),
  especie: fila.especie as Especie,
  propiedad: fila.propiedad as Propiedad,
});
